// ============================================================
// whoop : ce que l'appli demande (connecter, synchroniser, statut, déconnecter)
// ============================================================
// Chaque appel doit venir de quelqu'un de connecté à l'appli : on vérifie son jeton Supabase
// ici même (« Authorization: Bearer ... »), puis on ne touche qu'à SES lignes.
// Les jetons Whoop ne quittent jamais cette fonction : l'appli ne reçoit que les données.
import {
  admin, demanderJetons, nouvelEtat, RefusJetons, RETOURS_PERMIS, REDIRECT_URI,
  WHOOP_API, WHOOP_AUTH, WHOOP_CLIENT_ID, WHOOP_SCOPES
} from '../_shared/whoop.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const repondre = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const JOURS_HISTORIQUE = 30; // à la première synchro, on remonte 30 jours
const JOURS_RECOUVREMENT = 3; // Whoop peut recalculer les derniers jours : on les relit

type Db = ReturnType<typeof admin>;
type Connexion = { user_id: string; access_token: string; refresh_token: string | null; expire_le: string; connecte_le: string; derniere_synchro: string | null };

// ----- Le jour « local » d'une date Whoop (avec le décalage horaire de l'enregistrement) -----
function jourLocal(iso: string, decalage?: string): string {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(decalage || '');
  const minutes = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(Date.parse(iso) + minutes * 60000).toISOString().slice(0, 10);
}
// Le jour du « matin » d'un cycle Whoop : un cycle commence à l'endormissement (souvent avant minuit),
// sa récupération et sa dépense appartiennent à la journée qui suit. Midi après le début = le bon jour.
const jourDuMatin = (iso: string, decalage?: string) => jourLocal(new Date(Date.parse(iso) + 12 * 3600000).toISOString(), decalage);
const kcal = (kj?: number) => (typeof kj === 'number' ? Math.round(kj / 4.184) : null);

// ----- Les jetons : renouvelés s'ils expirent bientôt -----
// Un jeton de renouvellement Whoop ne sert qu'UNE fois. Si deux appareils (iPhone et Mac) renouvellent
// en même temps, le second serait refusé. Un seul renouvelle donc à la fois : il « réserve » la ligne
// en y mettant une date très ancienne ; les autres attendent, puis relisent les nouveaux jetons.
// La connexion n'est JAMAIS effacée ici : seul le bouton « Déconnecter » l'enlève.
const RESERVATION_MS = 20 * 365 * 86400000; // « réservé à l'instant T » s'écrit T moins 20 ans
const RESERVATION_MAX_MS = 20_000;          // une réservation abandonnée expire après 20 s
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function relireJetons(db: Db, c: Connexion) {
  const { data, error } = await db.from('whoop_connexions').select('access_token, refresh_token, expire_le').eq('user_id', c.user_id).maybeSingle();
  if (error || !data) throw new Error('connexion illisible');
  Object.assign(c, data);
}

// refuse : le jeton que Whoop vient de refuser (il faut en obtenir un autre)
async function jetonValide(db: Db, c: Connexion, refuse?: string): Promise<string> {
  if (refuse) await relireJetons(db, c);
  for (let essai = 0; essai < 30; essai++) {
    const expire = Date.parse(c.expire_le);
    if (c.access_token !== refuse && expire - Date.now() > 60_000) return c.access_token;
    if (!c.refresh_token) throw new Error('reconnecter');
    // Un autre appareil est-il déjà en train de renouveler ?
    const age = Date.now() - (expire + RESERVATION_MS);
    if (age >= 0 && age < RESERVATION_MAX_MS) { await pause(1000); await relireJetons(db, c); continue; }
    // On réserve : ça ne marche que si personne n'a touché à la ligne depuis notre lecture
    const { data: reservee, error } = await db.from('whoop_connexions')
      .update({ expire_le: new Date(Date.now() - RESERVATION_MS).toISOString() })
      .eq('user_id', c.user_id).eq('expire_le', c.expire_le).select('user_id');
    if (error) throw new Error(`réservation impossible (${error.code})`);
    if (!reservee?.length) { await pause(500); await relireJetons(db, c); continue; }
    try {
      const j = await demanderJetons({ grant_type: 'refresh_token', refresh_token: c.refresh_token, scope: 'offline' });
      c.access_token = j.access_token;
      c.refresh_token = j.refresh_token ?? c.refresh_token;
      c.expire_le = new Date(Date.now() + j.expires_in * 1000).toISOString();
    } catch (e) {
      // On rend la ligne telle qu'elle était, pour pouvoir réessayer plus tard
      await db.from('whoop_connexions').update({ expire_le: new Date().toISOString() }).eq('user_id', c.user_id);
      if (e instanceof RefusJetons && [400, 401].includes(e.code)) throw new Error('reconnecter');
      throw e;
    }
    // Les nouveaux jetons doivent absolument être gardés : on insiste si l'écriture échoue
    for (let k = 0; k < 4; k++) {
      const { error: e2 } = await db.from('whoop_connexions').update({
        access_token: c.access_token, refresh_token: c.refresh_token, expire_le: c.expire_le
      }).eq('user_id', c.user_id);
      if (!e2) break;
      console.error('whoop : jetons non enregistrés, nouvel essai', e2.code);
      await pause(500);
    }
    return c.access_token;
  }
  throw new Error('renouvellement trop long');
}

// ----- Lire une collection Whoop, page par page -----
async function lireCollection(db: Db, c: Connexion, chemin: string, debut: string, fin?: string) {
  const resultats: Record<string, unknown>[] = [];
  let suivant: string | null = null;
  for (let page = 0; page < 40; page++) {
    const url = new URL(`${WHOOP_API}${chemin}`);
    url.searchParams.set('limit', '25');
    url.searchParams.set('start', debut);
    if (fin) url.searchParams.set('end', fin);
    if (suivant) url.searchParams.set('nextToken', suivant);
    const jeton = await jetonValide(db, c);
    let r = await fetch(url, { headers: { Authorization: `Bearer ${jeton}` } });
    if (r.status === 401) {
      await r.body?.cancel();
      r = await fetch(url, { headers: { Authorization: `Bearer ${await jetonValide(db, c, jeton)}` } });
    }
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error(`lecture ${chemin} refusée (code ${r.status})`);
    }
    const j = await r.json();
    resultats.push(...(j.records || []));
    suivant = j.next_token || j.nextToken || null;
    if (!suivant) break;
  }
  return resultats;
}

// ----- Synchroniser : séances, sommeil, récupération, cycles (dépense de la journée) -----
// deno-lint-ignore no-explicit-any
type R = any;
async function synchroniser(db: Db, c: Connexion) {
  const depuisMs = c.derniere_synchro
    ? Math.max(Date.parse(c.derniere_synchro) - JOURS_RECOUVREMENT * 86400000, Date.now() - JOURS_HISTORIQUE * 86400000)
    : Date.now() - JOURS_HISTORIQUE * 86400000;
  const compte = await importer(db, c, new Date(depuisMs).toISOString());
  const maintenant = new Date().toISOString();
  await db.from('whoop_connexions').update({ derniere_synchro: maintenant }).eq('user_id', c.user_id);
  return { ...compte, derniereSynchro: maintenant };
}

// L'historique : les mois d'avant la connexion (une seule fois, demandé par l'appli)
const JOURS_HISTORIQUE_MAX = 365;
async function historique(db: Db, c: Connexion, jours: number) {
  const n = Math.max(30, Math.min(JOURS_HISTORIQUE_MAX, Math.round(jours) || 180));
  return await importer(db, c, new Date(Date.now() - n * 86400000).toISOString(), new Date().toISOString());
}

async function importer(db: Db, c: Connexion, debut: string, fin?: string) {
  const cycles: R[] = await lireCollection(db, c, '/v2/cycle', debut, fin);
  const recuperations: R[] = await lireCollection(db, c, '/v2/recovery', debut, fin);
  const sommeils: R[] = await lireCollection(db, c, '/v2/activity/sleep', debut, fin);
  const seances: R[] = await lireCollection(db, c, '/v2/activity/workout', debut, fin);

  const jourDuCycle = new Map(cycles.map((x) => [String(x.id), jourDuMatin(x.start, x.timezone_offset)]));
  const lignes: Record<string, unknown>[] = [];
  const ajouter = (type: string, id: unknown, jour: string, donnees: Record<string, unknown>) =>
    lignes.push({ user_id: c.user_id, type, whoop_id: String(id), jour, donnees, maj_le: new Date().toISOString() });

  cycles.forEach((x) => ajouter('cycle', x.id, jourDuMatin(x.start, x.timezone_offset), {
    debut: x.start, fin: x.end ?? null, etat: x.score_state,
    kcal: kcal(x.score?.kilojoule), effort: x.score?.strain ?? null
  }));
  recuperations.forEach((x) => ajouter('recuperation', x.cycle_id, jourDuCycle.get(String(x.cycle_id)) || jourLocal(x.created_at), {
    etat: x.score_state, calibrage: x.score?.user_calibrating ?? false,
    score: x.score?.recovery_score ?? null, fcRepos: x.score?.resting_heart_rate ?? null,
    vfc: x.score?.hrv_rmssd_milli ?? null
  }));
  sommeils.forEach((x) => {
    const s = x.score?.stage_summary || {};
    const dort = (s.total_light_sleep_time_milli || 0) + (s.total_slow_wave_sleep_time_milli || 0) + (s.total_rem_sleep_time_milli || 0);
    ajouter('sommeil', x.id, jourLocal(x.end, x.timezone_offset), {
      debut: x.start, fin: x.end, decalage: x.timezone_offset ?? null, sieste: !!x.nap, etat: x.score_state,
      minutes: Math.round(dort / 60000), performance: x.score?.sleep_performance_percentage ?? null,
      efficacite: x.score?.sleep_efficiency_percentage ?? null
    });
  });
  seances.forEach((x) => ajouter('seance', x.id, jourLocal(x.start, x.timezone_offset), {
    debut: x.start, fin: x.end, sport: x.sport_name ?? null, etat: x.score_state,
    minutes: Math.round((Date.parse(x.end) - Date.parse(x.start)) / 60000),
    kcal: kcal(x.score?.kilojoule), effort: x.score?.strain ?? null,
    fcMoy: x.score?.average_heart_rate ?? null, fcMax: x.score?.max_heart_rate ?? null,
    distance: x.score?.distance_meter ?? null
  }));

  for (let i = 0; i < lignes.length; i += 200) {
    const { error } = await db.from('whoop_donnees').upsert(lignes.slice(i, i + 200));
    if (error) throw new Error(`enregistrement impossible (${error.code})`);
  }
  return { seances: seances.length, sommeils: sommeils.length, recuperations: recuperations.length, cycles: cycles.length };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return repondre({ erreur: 'méthode' }, 405);

  // Qui appelle ? (jeton de session Supabase de l'appli)
  const db = admin();
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: qui } = jeton ? await db.auth.getUser(jeton) : { data: { user: null } };
  const user = qui?.user;
  if (!user) return repondre({ erreur: 'non connecté' }, 401);

  let corps: { action?: string; retour?: string; jours?: number } = {};
  try { corps = await req.json(); } catch (_e) { /* corps vide */ }

  try {
    const { data: connexion, error: erreurBase } = await db.from('whoop_connexions')
      .select('user_id, access_token, refresh_token, expire_le, connecte_le, derniere_synchro')
      .eq('user_id', user.id).maybeSingle();
    if (erreurBase) {
      console.error('whoop : lecture whoop_connexions', erreurBase.code);
      return repondre({ erreur: 'base pas prête', code: erreurBase.code }, 500);
    }

    switch (corps.action) {
      case 'statut':
        return repondre({ connecte: !!connexion, depuis: connexion?.connecte_le ?? null, derniereSynchro: connexion?.derniere_synchro ?? null });

      case 'connecter': {
        // Un state à usage unique, relié à ce compte ; les anciens de ce compte sont effacés
        const retour = RETOURS_PERMIS.includes(corps.retour || '') ? corps.retour! : RETOURS_PERMIS[0];
        const etat = nouvelEtat();
        await db.from('whoop_etats').delete().eq('user_id', user.id);
        const { error } = await db.from('whoop_etats').insert({ etat, user_id: user.id, retour });
        if (error) {
          console.error('whoop : écriture whoop_etats', error.code);
          return repondre({ erreur: 'base pas prête', code: error.code }, 500);
        }
        const url = new URL(WHOOP_AUTH);
        url.searchParams.set('client_id', WHOOP_CLIENT_ID);
        url.searchParams.set('redirect_uri', REDIRECT_URI);
        url.searchParams.set('response_type', 'code');
        url.searchParams.set('scope', WHOOP_SCOPES);
        url.searchParams.set('state', etat);
        return repondre({ url: url.toString() });
      }

      case 'synchroniser': {
        if (!connexion) return repondre({ connecte: false });
        try {
          return repondre({ connecte: true, ...(await synchroniser(db, connexion as Connexion)) });
        } catch (e) {
          if (e instanceof Error && e.message === 'reconnecter') {
            // Whoop demande une nouvelle autorisation. On ne supprime rien : la connexion et les
            // données restent dans le compte, l'appli propose juste de « Renouveler l'autorisation ».
            return repondre({ connecte: true, reconnecter: true, derniereSynchro: connexion.derniere_synchro });
          }
          throw e;
        }
      }

      case 'historique': {
        if (!connexion) return repondre({ connecte: false });
        return repondre({ connecte: true, ...(await historique(db, connexion as Connexion, corps.jours || 180)) });
      }

      case 'deconnecter': {
        if (connexion) {
          // On prévient Whoop (si ça échoue, on efface quand même tout de notre côté)
          try {
            const r = await fetch(`${WHOOP_API}/v2/user/access`, {
              method: 'DELETE', headers: { Authorization: `Bearer ${await jetonValide(db, connexion as Connexion)}` }
            });
            await r.body?.cancel();
          } catch (_e) { /* tant pis */ }
        }
        await db.from('whoop_connexions').delete().eq('user_id', user.id);
        await db.from('whoop_etats').delete().eq('user_id', user.id);
        await db.from('whoop_donnees').delete().eq('user_id', user.id);
        return repondre({ connecte: false });
      }

      default:
        return repondre({ erreur: 'action inconnue' }, 400);
    }
  } catch (e) {
    console.error('whoop :', e instanceof Error ? e.message : 'erreur');
    return repondre({ erreur: 'Whoop ne répond pas pour le moment.' }, 502);
  }
});
