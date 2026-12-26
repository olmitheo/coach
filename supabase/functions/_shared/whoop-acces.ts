// ============================================================
// L'accès à Whoop d'une personne : garder ses jetons valides, ou retirer l'accès
// ============================================================
// Sert à « whoop » (synchroniser, déconnecter) et à « compte » (supprimer le compte).
// Les jetons ne sont jamais écrits dans les logs, ni renvoyés à l'appli.
import { admin, demanderJetons, RefusJetons, WHOOP_API } from './whoop.ts';

export type Db = ReturnType<typeof admin>;
export type Connexion = { user_id: string; access_token: string; refresh_token: string | null; expire_le: string; connecte_le: string; derniere_synchro: string | null };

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
export async function jetonValide(db: Db, c: Connexion, refuse?: string): Promise<string> {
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

// ----- Retirer l'accès : Coach disparaît du compte Whoop -----
// Whoop répond 204 quand c'est fait. Toute autre réponse est un échec : on ne fait pas semblant.
export async function retirerAcces(db: Db, c: Connexion): Promise<void> {
  const demander = (jeton: string) => fetch(`${WHOOP_API}/v2/user/access`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${jeton}` }, signal: AbortSignal.timeout(15_000)
  });
  const jeton = await jetonValide(db, c);
  let r = await demander(jeton);
  await r.body?.cancel();
  if (r.status === 401) { // jeton refusé avant l'heure : on en demande un autre, une seule fois
    r = await demander(await jetonValide(db, c, jeton));
    await r.body?.cancel();
  }
  if (r.status !== 204) throw new Error(`retrait refusé par Whoop (code ${r.status})`);
}
