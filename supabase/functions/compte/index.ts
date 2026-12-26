// ============================================================
// compte : supprimer définitivement son propre compte
// ============================================================
// - réservée à la personne connectée : on supprime le compte du jeton, jamais un autre ;
// - il faut envoyer le mot SUPPRIMER, tapé dans l'appli ;
// - si Whoop est relié, on retire d'abord l'accès chez Whoop. S'il ne répond pas, on ne supprime rien et
//   on le dit : la personne réessaie, ou demande de supprimer quand même (sansWhoop) ;
// - toutes les tables sont liées au compte (on delete cascade) : ses données partent avec lui.
import { admin } from '../_shared/whoop.ts';
import { type Connexion, retirerAcces } from '../_shared/whoop-acces.ts';
import { avecCors } from '../_shared/cors.ts';

const repondre = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(avecCors(async (req) => {
  if (req.method !== 'POST') return repondre({ erreur: 'methode' }, 405);
  const db = admin();
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: qui } = jeton ? await db.auth.getUser(jeton) : { data: { user: null } };
  const user = qui?.user;
  if (!user) return repondre({ erreur: 'non_connecte' }, 401);

  let envoi: { action?: unknown; confirmation?: unknown; sansWhoop?: unknown } = {};
  try { envoi = (await req.json()) || {}; } catch (_e) { /* refusé juste après */ }
  if (envoi.action !== 'supprimer' || envoi.confirmation !== 'SUPPRIMER') return repondre({ erreur: 'confirmation' }, 400);

  // Avant le compte : après, les jetons Whoop n'existent plus et on ne pourrait plus rien retirer
  const { data: connexion, error: erreurBase } = await db.from('whoop_connexions')
    .select('user_id, access_token, refresh_token, expire_le, connecte_le, derniere_synchro')
    .eq('user_id', user.id).maybeSingle();
  if (erreurBase) {
    console.error('compte : lecture whoop_connexions', erreurBase.code);
    return repondre({ erreur: 'indisponible' }, 502);
  }
  let whoop = 'aucun';
  if (connexion) {
    try {
      await retirerAcces(db, connexion as Connexion);
      whoop = 'retire';
      // Effacée tout de suite : si la suite échoue, un nouvel essai ne redemandera pas à Whoop
      await db.from('whoop_connexions').delete().eq('user_id', user.id);
    } catch (e) {
      console.error('compte : accès Whoop non retiré,', e instanceof Error ? e.message : 'erreur');
      if (envoi.sansWhoop !== true) return repondre({ erreur: 'whoop' }, 502);
      whoop = 'non_retire';
    }
  }

  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) {
    console.error('compte : suppression impossible', error.status ?? 'erreur');
    return repondre({ erreur: 'indisponible' }, 502);
  }
  return repondre({ supprime: true, whoop });
}));
