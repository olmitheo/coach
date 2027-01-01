// ============================================================
// Les fonctions « whoop », « notifications » et « supprimer-compte », avec une vraie base locale et deux comptes
// ============================================================
// Lancer : npm run test:fonctions (dans web/), avec Supabase démarré en local.
// Whoop et Apple sont imités ici même : aucun appel ne sort de l'ordinateur.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { b64uDecode, b64uEncode } from '../_shared/webpush.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
if (!['127.0.0.1', 'localhost'].includes(new URL(URL_BASE).hostname)) throw new Error('Seulement sur la base locale.');

const verifier = (vrai: unknown, quoi: string) => { if (!vrai) throw new Error(quoi); };
const egal = (a: unknown, b: unknown, quoi: string) =>
  verifier(JSON.stringify(a) === JSON.stringify(b), `${quoi} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`);

// ----- Des clés de notification neuves, juste pour ces tests -----
const vapid = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
Deno.env.set('VAPID_PRIVATE_KEY', (await crypto.subtle.exportKey('jwk', vapid.privateKey)).d!);
Deno.env.set('VAPID_PUBLIC_KEY', b64uEncode(new Uint8Array(await crypto.subtle.exportKey('raw', vapid.publicKey))));
Deno.env.set('WHOOP_CLIENT_SECRET', 'secret-invente');

// ----- Le faux Whoop et le faux Apple -----
const faux = {
  jetons: 0, renouvellements: 0, refuserRenouvellement: false, retraits: 0, retraitEnPanne: false, lectures: [] as URL[],
  pousses: [] as { adresse: string; corps: Uint8Array<ArrayBuffer>; entetes: Headers }[], codePush: 201, ailleurs: [] as string[],
};
const il = (jours: number, heure = 12) => { const d = new Date(Date.now() - jours * 86400000); d.setUTCHours(heure, 0, 0, 0); return d.toISOString(); };
const DONNEES: Record<string, unknown[]> = {
  '/developer/v2/cycle': [{ id: 1, start: il(3, 22), end: il(2, 22), timezone_offset: '+01:00', score_state: 'SCORED', score: { kilojoule: 10460, strain: 12.5 } }],
  '/developer/v2/recovery': [{ cycle_id: 1, created_at: il(2), score_state: 'SCORED', score: { recovery_score: 42, resting_heart_rate: 55, hrv_rmssd_milli: 61.2 } }],
  '/developer/v2/activity/sleep': [{ id: 's1', start: il(3, 22), end: il(2, 6), timezone_offset: '+01:00', score_state: 'SCORED', score: { stage_summary: { total_light_sleep_time_milli: 14400000, total_slow_wave_sleep_time_milli: 5400000, total_rem_sleep_time_milli: 5400000 }, sleep_performance_percentage: 88 } }],
  '/developer/v2/activity/workout': Array.from({ length: 30 }, (_, i) => ({ id: `w${i}`, start: il(i + 1, 17), end: il(i + 1, 18), timezone_offset: '+01:00', sport_name: 'padel', score_state: 'SCORED', score: { kilojoule: 2000, strain: 9 } })),
};
const vraiFetch = globalThis.fetch;
globalThis.fetch = async (entree: string | URL | Request, init?: RequestInit) => {
  const url = new URL(entree instanceof Request ? entree.url : entree);
  if (url.origin === new URL(URL_BASE).origin) return vraiFetch(entree, init);
  if (url.hostname.endsWith('.push.apple.com')) {
    faux.pousses.push({ adresse: url.href, corps: new Uint8Array(init!.body as Uint8Array<ArrayBuffer>), entetes: new Headers(init!.headers) });
    return new Response(null, { status: faux.codePush });
  }
  if (url.hostname !== 'api.prod.whoop.com') { faux.ailleurs.push(url.href); throw new Error('appel interdit'); }
  if (url.pathname === '/oauth/oauth2/token') {
    const p = init!.body as URLSearchParams;
    if (p.get('client_secret') !== 'secret-invente') return new Response(null, { status: 401 });
    if (p.get('grant_type') === 'refresh_token') {
      faux.renouvellements += 1;
      if (faux.refuserRenouvellement) return new Response(null, { status: 400 });
    } else if (p.get('code') !== 'bon-code' || p.get('redirect_uri') !== 'https://coach-olmitheo.vercel.app/whoop/retour') return new Response(null, { status: 400 });
    faux.jetons += 1;
    return Response.json({ access_token: `acces-${faux.jetons}`, refresh_token: `renouveler-${faux.jetons}`, expires_in: 3600 });
  }
  if (url.pathname === '/developer/v2/user/access') {
    faux.retraits += 1;
    return new Response(null, { status: faux.retraitEnPanne ? 500 : 204 });
  }
  faux.lectures.push(url);
  // Deux pages, comme Whoop
  const tout = DONNEES[url.pathname];
  const debut = Number(url.searchParams.get('nextToken') ?? 0);
  return Response.json({ records: tout.slice(debut, debut + 25), next_token: tout.length > debut + 25 ? String(debut + 25) : null });
};

// ----- Les trois fonctions, sans serveur : on garde ce qu'elles donnent à Deno.serve -----
type Traiter = (req: Request) => Promise<Response>;
const recues: Traiter[] = [];
Deno.serve = ((t: Traiter) => { recues.push(t); }) as unknown as typeof Deno.serve;
await import('../whoop/index.ts');
await import('../notifications/index.ts');
await import('../supprimer-compte/index.ts');
const [whoop, notifications, supprimer] = recues;

const appeler = async (f: Traiter, corps: unknown, entetes: Record<string, string> = {}) => {
  const r = await f(new Request('http://fonction.test', { method: 'POST', body: JSON.stringify(corps), headers: entetes }));
  return { status: r.status, corps: await r.json() };
};

// ----- Deux comptes inventés -----
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(URL_BASE, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
async function compte(nom: string) {
  const email = `${nom}-${crypto.randomUUID()}@example.test`;
  const password = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient(URL_BASE, Deno.env.get('SUPABASE_ANON_KEY')!, options);
  const { data: s, error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user!.id, client, motDePasse: password, entete: { Authorization: `Bearer ${s.session!.access_token}` } };
}
const [A, B] = [await compte('a'), await compte('b')];
const etatDe = async (c: typeof A) => new URL((await appeler(whoop, { action: 'connecter' }, c.entete)).corps.url).searchParams.get('state')!;
const connexion = async (id: string) => (await db.from('whoop_connexions').select('*').eq('user_id', id).maybeSingle()).data;

const essai = (nom: string, faire: () => Promise<void>) => Deno.test({ name: nom, fn: faire, sanitizeOps: false, sanitizeResources: false });

essai('Sans session, ou depuis un navigateur : refusé', async () => {
  for (const action of ['connecter', 'terminer', 'synchroniser', 'deconnecter']) egal((await appeler(whoop, { action })).status, 401, action);
  for (const action of ['cle', 'test']) egal((await appeler(notifications, { action })).status, 401, action);
  egal((await appeler(whoop, { action: 'synchroniser' }, { ...A.entete, Origin: 'https://autre.test' })).status, 403, 'origine');
  egal((await appeler(whoop, { action: 'connecter' }, { Authorization: 'Bearer faux' })).status, 401, 'faux jeton');
});

essai('Whoop : l’adresse d’autorisation renvoie vers la nouvelle appli', async () => {
  const url = new URL((await appeler(whoop, { action: 'connecter' }, A.entete)).corps.url);
  egal(url.searchParams.get('redirect_uri'), 'https://coach-olmitheo.vercel.app/whoop/retour', 'retour');
  egal(url.searchParams.get('scope'), 'offline read:recovery read:cycles read:sleep read:workout', 'droits demandés');
  verifier(url.searchParams.get('state')!.length >= 40, 'state trop court');
});

essai('Whoop : le lien de A ouvert par B est refusé, et ne sert plus à personne', async () => {
  const etat = await etatDe(A);
  egal((await appeler(whoop, { action: 'terminer', etat, code: 'bon-code' }, B.entete)).corps, { resultat: 'refuse' }, 'B avec le lien de A');
  egal([await connexion(A.id), await connexion(B.id), faux.jetons], [null, null, 0], 'rien n’est relié');
  egal((await appeler(whoop, { action: 'terminer', etat, code: 'bon-code' }, A.entete)).corps, { resultat: 'refuse' }, 'déjà brûlé');
});

essai('Whoop : lien inconnu, expiré, ou refus sur la page de Whoop', async () => {
  egal((await appeler(whoop, { action: 'terminer', etat: 'x'.repeat(43), code: 'bon-code' }, A.entete)).corps.resultat, 'refuse', 'inconnu');
  egal((await appeler(whoop, { action: 'terminer' }, A.entete)).corps.resultat, 'refuse', 'vide');
  const vieux = await etatDe(A);
  await db.from('whoop_etats').update({ cree_le: new Date(Date.now() - 11 * 60000).toISOString() }).eq('etat', vieux);
  egal((await appeler(whoop, { action: 'terminer', etat: vieux, code: 'bon-code' }, A.entete)).corps.resultat, 'expire', 'expiré');
  egal((await appeler(whoop, { action: 'terminer', etat: await etatDe(A), code: '' }, A.entete)).corps.resultat, 'annule', 'refus');
  egal((await appeler(whoop, { action: 'terminer', etat: await etatDe(A), code: 'mauvais' }, A.entete)).status, 502, 'code refusé par Whoop');
  egal(await connexion(A.id), null, 'toujours rien');
});

essai('Whoop : connexion, puis six mois lus, page par page', async () => {
  const r = await appeler(whoop, { action: 'terminer', etat: await etatDe(A), code: 'bon-code' }, A.entete);
  egal(r.corps, { resultat: 'connecte' }, 'connexion');
  verifier(!JSON.stringify(r).includes('acces-'), 'un jeton est sorti');
  egal((await appeler(whoop, { action: 'synchroniser' }, A.entete)).corps, { connecte: true }, 'synchro');
  const recul = (Date.now() - Date.parse(faux.lectures[0].searchParams.get('start')!)) / 86400000;
  verifier(Math.abs(recul - 180) < 1, `recul de ${recul} jours`);
  const { data } = await A.client.from('whoop_donnees').select('type, whoop_id, jour, donnees');
  egal(['cycle', 'recuperation', 'sommeil', 'seance'].map((t) => data!.filter((l) => l.type === t).length), [1, 1, 1, 30], 'lignes');
  const cycle = data!.find((l) => l.type === 'cycle')!;
  egal([cycle.jour, cycle.donnees.kcal, cycle.donnees.effort], [il(2).slice(0, 10), 2500, 12.5], 'la journée du cycle');
  egal(data!.find((l) => l.type === 'recuperation')!.jour, cycle.jour, 'la récupération du même matin');
  egal(data!.find((l) => l.type === 'sommeil')!.donnees.minutes, 420, 'le sommeil');
});

essai('Whoop : B ne voit rien de A, et personne ne lit un jeton', async () => {
  for (const table of ['whoop_donnees', 'whoop_connexions']) {
    egal((await B.client.from(table).select('user_id')).data, [], `${table} vue par B`);
  }
  egal((await A.client.from('whoop_connexions').select('user_id, a_renouveler')).data, [{ user_id: A.id, a_renouveler: false }], 'A voit son état');
  for (const colonne of ['access_token', 'refresh_token', '*']) {
    egal((await A.client.from('whoop_connexions').select(colonne)).error?.code, '42501', `${colonne} lu par A`);
  }
  egal((await A.client.from('whoop_etats').select('etat')).error?.code, '42501', 'whoop_etats');
  egal((await appeler(whoop, { action: 'synchroniser' }, B.entete)).corps, { connecte: false }, 'B n’est pas relié');
});

essai('Whoop : pas plus d’une synchro par minute, puis seulement les derniers jours', async () => {
  faux.lectures = [];
  await appeler(whoop, { action: 'synchroniser' }, A.entete);
  egal(faux.lectures.length, 0, 'lectures dans la minute');
  await db.from('whoop_connexions').update({ derniere_synchro: new Date(Date.now() - 3600000).toISOString() }).eq('user_id', A.id);
  await appeler(whoop, { action: 'synchroniser' }, A.entete);
  const recul = (Date.now() - Date.parse(faux.lectures[0].searchParams.get('start')!)) / 86400000;
  verifier(recul > 3 && recul < 3.2, `recul de ${recul} jours`);
  egal((await A.client.from('whoop_donnees').select('whoop_id')).data!.length, 33, 'aucun doublon');
});

essai('Whoop : deux appareils en même temps ne renouvellent les jetons qu’une fois', async () => {
  faux.renouvellements = 0;
  await db.from('whoop_connexions').update({ derniere_synchro: null, expire_le: new Date(Date.now() - 1000).toISOString() }).eq('user_id', A.id);
  const deux = await Promise.all([1, 2].map(() => appeler(whoop, { action: 'synchroniser' }, A.entete)));
  egal(deux.map((r) => r.corps), [{ connecte: true }, { connecte: true }], 'les deux réussissent');
  egal(faux.renouvellements, 1, 'renouvellements');
});

essai('Whoop : autorisation retirée, puis redonnée, sans rien perdre', async () => {
  const avant = await connexion(A.id);
  faux.refuserRenouvellement = true;
  await db.from('whoop_connexions').update({ derniere_synchro: il(1), expire_le: new Date(Date.now() - 1000).toISOString() }).eq('user_id', A.id);
  egal((await appeler(whoop, { action: 'synchroniser' }, A.entete)).corps, { connecte: true, reconnecter: true }, 'à renouveler');
  egal((await A.client.from('whoop_connexions').select('a_renouveler')).data, [{ a_renouveler: true }], 'l’appli le sait');
  egal((await A.client.from('whoop_donnees').select('whoop_id')).data!.length, 33, 'données gardées');
  faux.refuserRenouvellement = false;
  await appeler(whoop, { action: 'terminer', etat: await etatDe(A), code: 'bon-code' }, A.entete);
  const apres = await connexion(A.id);
  egal([apres.a_renouveler, apres.connecte_le, !!apres.derniere_synchro], [false, avant.connecte_le, true], 'même connexion');
});

essai('Whoop : déconnecter efface tout chez A et rien chez B', async () => {
  await appeler(whoop, { action: 'terminer', etat: await etatDe(B), code: 'bon-code' }, B.entete);
  await appeler(whoop, { action: 'synchroniser' }, B.entete);
  egal((await appeler(whoop, { action: 'deconnecter' }, A.entete)).corps, { connecte: false, retire: true }, 'A déconnecté');
  egal([faux.retraits, await connexion(A.id), (await db.from('whoop_donnees').select('type').eq('user_id', A.id)).data!.length], [1, null, 0], 'plus rien chez A');
  egal([!!(await connexion(B.id)), (await db.from('whoop_donnees').select('type').eq('user_id', B.id)).data!.length], [true, 33], 'B intact');
  faux.retraitEnPanne = true;
  egal((await appeler(whoop, { action: 'deconnecter' }, B.entete)).corps, { connecte: false, retire: false }, 'Whoop en panne : dit, et effacé ici');
  egal(await connexion(B.id), null, 'B effacé');
});

// ----- Les notifications -----
const telephone = async () => {
  const cles = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const publique = new Uint8Array(await crypto.subtle.exportKey('raw', cles.publicKey));
  return { cles, publique, auth: crypto.getRandomValues(new Uint8Array(16)), adresse: `https://web.push.apple.com/${crypto.randomUUID()}` };
};
type Telephone = Awaited<ReturnType<typeof telephone>>;
const abonner = (c: typeof A, t: Telephone) => c.client.from('notif_abonnements').insert({ endpoint: t.adresse, p256dh: b64uEncode(t.publique), auth: b64uEncode(t.auth), fuseau: 'Europe/Paris' });

/** Ce que l'iPhone lirait : déchiffré comme le fait le navigateur (RFC 8291) */
async function lireMessage(t: Telephone, corps: Uint8Array<ArrayBuffer>) {
  const octets = (s: string) => new TextEncoder().encode(s);
  const hkdf = async (salt: Uint8Array<ArrayBuffer>, cle: ArrayBuffer | Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, n: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', cle, 'HKDF', false, ['deriveBits']), n * 8));
  const [sel, serveur] = [corps.slice(0, 16), corps.slice(21, 86)];
  const partage = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', serveur, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, t.cles.privateKey, 256);
  const ikm = await hkdf(t.auth, partage, new Uint8Array([...octets('WebPush: info\0'), ...t.publique, ...serveur]), 32);
  const cle = await crypto.subtle.importKey('raw', await hkdf(sel, ikm, octets('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const clair = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hkdf(sel, ikm, octets('Content-Encoding: nonce\0'), 12) }, cle, corps.slice(86)));
  return JSON.parse(new TextDecoder().decode(clair.slice(0, clair.lastIndexOf(2))));
}
/** Un fuseau où il est à peu près cette heure en ce moment */
const fuseauOuIlEst = (heure: number) => {
  let d = (heure - new Date().getUTCHours() + 24) % 24;
  if (d > 12) d -= 24;
  return d === 0 ? 'Etc/GMT' : `Etc/GMT${d > 0 ? '-' : '+'}${Math.abs(d)}`; // (le signe est inversé dans ces noms)
};
const rappel = (cle: string, plus = {}) => ({
  cle, type: 'diner', quand: new Date(Date.now() - 60000).toISOString(), expire: new Date(Date.now() + 3600000).toISOString(),
  fuseau: fuseauOuIlEst(12), titre: 'Dîner', texte: 'Tu n’as pas noté ton dîner.', lien: '/repas', ...plus,
});
const programmer = async (c: typeof A, liste: unknown[]) => egal((await c.client.rpc('programmer_rappels', { p_rappels: liste })).error, null, 'programmer');
const secretCron = async () => ({ 'x-cron': (await db.from('notif_cle_cron').select('secret').single()).data!.secret });

essai('Notifications : la clé publique, et l’adresse que le Cron appellera', async () => {
  egal((await appeler(notifications, { action: 'cle' }, A.entete)).corps, { cle: Deno.env.get('VAPID_PUBLIC_KEY') }, 'clé');
  egal((await db.from('notif_cle_cron').select('adresse').single()).data!.adresse, `${URL_BASE}/functions/v1/notifications`, 'adresse');
});

essai('Notifications : l’envoi demande le mot de passe interne', async () => {
  egal((await appeler(notifications, { action: 'envoyer' })).status, 401, 'sans rien');
  egal((await appeler(notifications, { action: 'envoyer' }, { 'x-cron': 'faux' })).status, 401, 'mauvais');
  egal((await appeler(notifications, { action: 'envoyer' }, A.entete)).status, 401, 'une personne connectée');
});

essai('Notifications : chacun reçoit les siennes, lisibles et signées', async () => {
  const [ta, tb] = [await telephone(), await telephone()];
  egal([(await abonner(A, ta)).error, (await abonner(B, tb)).error], [null, null], 'abonnements');
  await programmer(A, [rappel('diner-a')]);
  await programmer(B, [rappel('seance-b', { type: 'seance', titre: 'Séance du jour', texte: 'Ta séance.', lien: '/sport' })]);
  egal((await appeler(notifications, { action: 'envoyer' }, await secretCron())).corps.envoyees, 2, 'envoyées');
  const de = (t: Telephone) => faux.pousses.filter((p) => p.adresse === t.adresse);
  egal([de(ta).length, de(tb).length], [1, 1], 'une chacun');
  egal(await lireMessage(ta, de(ta)[0].corps), { titre: 'Dîner', texte: 'Tu n’as pas noté ton dîner.', lien: '/repas', tag: 'diner-a' }, 'message de A');
  egal((await lireMessage(tb, de(tb)[0].corps)).lien, '/sport', 'message de B');
  const [, jeton] = /^vapid t=([^,]+), k=/.exec(de(ta)[0].entetes.get('Authorization')!)!;
  const [tete, corps, signature] = jeton.split('.');
  verifier(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, vapid.publicKey, b64uDecode(signature), new TextEncoder().encode(`${tete}.${corps}`)), 'signature');
  egal((await appeler(notifications, { action: 'envoyer' }, await secretCron())).corps.envoyees, 0, 'jamais deux fois');
});

essai('Notifications : rien la nuit, et trois par jour au plus', async () => {
  faux.pousses = [];
  await programmer(A, [rappel('nuit', { fuseau: fuseauOuIlEst(3) })]);
  egal((await appeler(notifications, { action: 'envoyer' }, await secretCron())).corps.envoyees, 0, 'la nuit');
  // Une est déjà partie aujourd'hui : il en reste deux
  await programmer(A, ['r1', 'r2', 'r3', 'r4'].map((cle) => rappel(cle)));
  egal((await appeler(notifications, { action: 'envoyer' }, await secretCron())).corps.envoyees, 2, 'le maximum');
});

essai('Notifications : téléphone disparu oublié, adresse inconnue jamais appelée', async () => {
  await db.from('notif_abonnements').delete().eq('user_id', B.id);
  await B.client.from('notif_abonnements').insert({ endpoint: 'https://piege.test/x', p256dh: 'x', auth: 'x' });
  egal((await appeler(notifications, { action: 'test' }, B.entete)).corps, { abonnements: 1, recues: 0 }, 'adresse inconnue');
  egal(faux.ailleurs, [], 'aucun appel ailleurs');
  faux.codePush = 410;
  await appeler(notifications, { action: 'test' }, A.entete);
  egal((await A.client.from('notif_abonnements').select('endpoint')).data, [], 'oublié');
  faux.codePush = 201;
});

// ----- Supprimer son compte -----
const existe = async (id: string) => !!(await db.auth.admin.getUserById(id)).data.user;
const demande = (c: typeof A, plus = {}) => ({ confirmation: 'SUPPRIMER', motDePasse: c.motDePasse, ...plus });

essai('Supprimer : sans session, sans le mot, ou avec un mauvais mot de passe, rien ne bouge', async () => {
  egal((await appeler(supprimer, demande(A))).status, 401, 'sans session');
  egal((await appeler(supprimer, demande(A), { ...A.entete, Origin: 'https://autre.test' })).status, 403, 'depuis un navigateur');
  egal((await appeler(supprimer, demande(A, { confirmation: 'oui' }), A.entete)).status, 400, 'mauvais mot');
  egal((await appeler(supprimer, { confirmation: 'SUPPRIMER' }, A.entete)).status, 400, 'sans mot de passe');
  egal((await appeler(supprimer, demande(A, { motDePasse: 'faux-mot-de-passe' }), A.entete)).corps, { resultat: 'motdepasse' }, 'faux mot de passe');
  egal((await appeler(supprimer, demande(B), A.entete)).corps, { resultat: 'motdepasse' }, 'le mot de passe de B avec la session de A');
  egal([await existe(A.id), await existe(B.id)], [true, true], 'les deux comptes restent');
});

essai('Supprimer : Whoop en panne le dit, rien n’est effacé, la vérification ne laisse pas de session', async () => {
  await appeler(whoop, { action: 'terminer', etat: await etatDe(A), code: 'bon-code' }, A.entete);
  faux.retraitEnPanne = true;
  egal((await appeler(supprimer, demande(A), A.entete)).corps, { resultat: 'whoop' }, 'Whoop en panne');
  egal([await existe(A.id), !!(await connexion(A.id))], [true, true], 'tout est encore là');
  verifier((await A.client.auth.getUser()).data.user, 'la session de A marche toujours');
});

essai('Supprimer : A efface tout ce qui est à A, et rien de B', async () => {
  await A.client.from('pesees').insert({ jour: '2026-01-01', kg: 70 });
  await A.client.from('consentements').insert({ type: 'sante', version: 'v1', accorde: true });
  await B.client.from('pesees').insert({ jour: '2026-01-01', kg: 71 });
  faux.retraitEnPanne = false;
  faux.retraits = 0;
  // Le compte visé est celui de la session, quoi que dise la demande
  egal((await appeler(supprimer, demande(A, { user_id: B.id, compte: B.id }), A.entete)).corps, { resultat: 'supprime', whoopRetire: true }, 'A supprimé');
  egal([faux.retraits, await existe(A.id), await connexion(A.id)], [1, false, null], 'accès retiré chez Whoop, compte parti');
  egal((await B.client.from('pesees').select('kg')).data, [{ kg: 71 }], 'B garde sa pesée');
  egal(await existe(B.id), true, 'B existe');
  egal((await appeler(supprimer, demande(A), A.entete)).status, 401, 'l’ancienne session ne sert plus');
});

essai('Supprimer : quand même, si Whoop ne répond toujours pas', async () => {
  await appeler(whoop, { action: 'terminer', etat: await etatDe(B), code: 'bon-code' }, B.entete);
  faux.retraitEnPanne = true;
  egal((await appeler(supprimer, demande(B, { sansWhoop: true }), B.entete)).corps, { resultat: 'supprime', whoopRetire: false }, 'dit que Whoop garde l’accès');
  egal(await existe(B.id), false, 'B parti');
});

essai('Ménage : plus aucun compte inventé', async () => {
  for (const c of [A, B]) if (await existe(c.id)) await db.auth.admin.deleteUser(c.id);
  await db.from('notif_cle_cron').update({ adresse: null }).eq('id', 1);
});
