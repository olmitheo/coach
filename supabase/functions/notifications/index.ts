// ============================================================
// notifications : envoie les rappels prévus par l'appli
// ============================================================
// Trois actions :
// - « envoyer » : la tâche planifiée (Cron), toutes les 5 minutes, avec le mot de passe interne de la base ;
// - « cle » : la clé publique dont un téléphone a besoin pour s'abonner ;
// - « test » : le bouton « Envoyer une notification test ».
// Les deux dernières demandent la session de la personne.
// Règles : au maximum 3 notifications par jour, jamais entre 22 h et 8 h (à l'heure du téléphone).
import { admin, type Db, quiAppelle, repondre, servir } from '../_shared/serveur.ts';
import { clePubliqueVapid, envoyerPush } from '../_shared/webpush.ts';

const MAX_PAR_JOUR = 3;
const HEURE_DEBUT = 8;  // pas avant 8 h…
const HEURE_FIN = 22;   // …ni à partir de 22 h

type Abonnement = { user_id: string; endpoint: string; p256dh: string; auth: string };
type Prevue = { user_id: string; cle: string; type: string; quand: string; expire: string; fuseau: string; titre: string; texte: string; lien: string };

// L'heure et le jour à l'heure du téléphone
function local(fuseau: string, date: Date): { heure: number; jour: string } {
  let f: Intl.DateTimeFormat;
  try { f = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }); }
  catch (_e) { f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }); }
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { heure: Number(p.hour), jour: `${p.year}-${p.month}-${p.day}` };
}

// Envoie à tous les téléphones de la personne ; oublie les abonnements qu'Apple refuse (404, 410)
async function envoyerA(db: Db, abonnements: Abonnement[], contenu: unknown, ttl: number): Promise<number> {
  let recues = 0;
  for (const ab of abonnements) {
    try {
      const code = await envoyerPush(ab, contenu, ttl);
      if (code >= 200 && code < 300) recues += 1;
      else if (code === 404 || code === 410) await db.from('notif_abonnements').delete().eq('user_id', ab.user_id).eq('endpoint', ab.endpoint);
      else console.log(`envoi refusé : code ${code}`);
    } catch (e) {
      console.log(`envoi impossible : ${(e as Error).message}`);
    }
  }
  return recues;
}

async function envoyerLesRappels(db: Db) {
  const maintenant = new Date();
  const iso = maintenant.toISOString();
  const { data: dues, error } = await db.from('notif_prevues').select('user_id, cle, type, quand, expire, fuseau, titre, texte, lien')
    .is('envoyee', null).lte('quand', iso).gt('expire', iso).order('quand').limit(300);
  if (error) throw new Error(`base : ${error.code}`);
  const parPersonne = new Map<string, Prevue[]>();
  for (const p of (dues || []) as Prevue[]) parPersonne.set(p.user_id, [...(parPersonne.get(p.user_id) || []), p]);

  let envoyees = 0;
  for (const [userId, liste] of parPersonne) {
    const { data: abonnements } = await db.from('notif_abonnements').select('user_id, endpoint, p256dh, auth').eq('user_id', userId);
    if (!abonnements || !abonnements.length) continue;
    const dejaEnvoyees = new Map<string, number>(); // par jour local
    for (const p of liste) {
      const { heure, jour } = local(p.fuseau, maintenant);
      if (heure < HEURE_DEBUT || heure >= HEURE_FIN) continue; // la nuit : on attend (ou on laisse expirer)
      if (!dejaEnvoyees.has(jour)) {
        const { count } = await db.from('notif_prevues').select('cle', { count: 'exact', head: true })
          .eq('user_id', userId).eq('jour_envoi', jour);
        dejaEnvoyees.set(jour, count || 0);
      }
      if (dejaEnvoyees.get(jour)! >= MAX_PAR_JOUR) continue; // déjà 3 aujourd'hui
      const ttl = (Date.parse(p.expire) - maintenant.getTime()) / 1000;
      const recues = await envoyerA(db, abonnements as Abonnement[], { titre: p.titre, texte: p.texte, lien: p.lien, tag: p.cle }, ttl);
      if (!recues) continue;
      await db.from('notif_prevues').update({ envoyee: iso, jour_envoi: jour }).eq('user_id', userId).eq('cle', p.cle);
      dejaEnvoyees.set(jour, dejaEnvoyees.get(jour)! + 1);
      envoyees += 1;
    }
  }
  return { aEnvoyer: (dues || []).length, envoyees };
}

// Le même temps de réponse que le mot de passe soit presque bon ou tout faux
async function memeSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))));
  return x.reduce((ecart, octet, i) => ecart | (octet ^ y[i]), 0) === 0;
}

Deno.serve(servir(async (req, corps) => {
  const db = admin();
  try {
    if (corps.action === 'envoyer') {
      const { data, error } = await db.from('notif_cle_cron').select('secret').eq('id', 1).maybeSingle();
      if (error) throw new Error(`base : ${error.code}`);
      if (!data || !await memeSecret(req.headers.get('x-cron') || '', data.secret)) return repondre({ erreur: 'refusé' }, 401);
      const bilan = await envoyerLesRappels(db);
      console.log(`rappels : ${bilan.envoyees} envoyé(s) sur ${bilan.aEnvoyer} prévu(s)`);
      return repondre(bilan);
    }

    const moi = await quiAppelle(db, req);
    if (!moi) return repondre({ erreur: 'non connecté' }, 401);

    if (corps.action === 'cle') {
      const cle = clePubliqueVapid();
      // La tâche planifiée apprend ici où appeler cette fonction
      const { error } = await db.from('notif_cle_cron').update({ adresse: `${Deno.env.get('SUPABASE_URL')}/functions/v1/notifications` }).eq('id', 1);
      if (error) throw new Error(`base : ${error.code}`);
      return repondre({ cle });
    }

    if (corps.action === 'test') {
      const { data, error } = await db.from('notif_abonnements').select('user_id, endpoint, p256dh, auth').eq('user_id', moi);
      if (error) throw new Error(`base : ${error.code}`);
      const abonnements = (data || []) as Abonnement[];
      const recues = await envoyerA(db, abonnements, {
        titre: 'Notification test', texte: 'Les rappels fonctionnent sur ce téléphone.', lien: '/profil', tag: 'test'
      }, 600);
      return repondre({ abonnements: abonnements.length, recues });
    }
    return repondre({ erreur: 'action inconnue' }, 400);
  } catch (e) {
    console.error('notifications :', e instanceof Error ? e.message : 'erreur');
    return repondre({ erreur: 'erreur serveur' }, 500);
  }
}));
