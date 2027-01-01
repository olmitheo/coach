// ============================================================
// supprimer-compte : effacer définitivement SON compte et toutes ses données
// ============================================================
// - seulement la personne de la session, jamais un autre compte ;
// - son mot de passe est redemandé et vérifié ICI : un téléphone laissé ouvert ne suffit pas ;
// - l'accès est d'abord retiré chez Whoop. S'il ne répond pas, rien n'est effacé et l'appli le dit :
//   la personne réessaie, ou demande de supprimer quand même (sansWhoop) ;
// - toutes les tables sont liées au compte (on delete cascade) : ses données partent avec lui.
// Le mot de passe n'est jamais écrit dans un journal.
import { type Connexion, retirerAcces } from '../_shared/whoop-acces.ts';
import { admin, repondre, servir } from '../_shared/serveur.ts';

Deno.serve(servir(async (req, corps) => {
  const db = admin();
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: qui } = jeton ? await db.auth.getUser(jeton) : { data: { user: null } };
  const moi = qui.user;
  if (!moi) return repondre({ erreur: 'non connecté' }, 401);
  const motDePasse = typeof corps.motDePasse === 'string' ? corps.motDePasse : '';
  if (corps.confirmation !== 'SUPPRIMER' || !motDePasse || motDePasse.length > 200 || !moi.email) return repondre({ erreur: 'confirmation' }, 400);

  // Un accès à part : après cette connexion, « db » perdrait ses droits de serveur
  const essai = admin();
  const { data: session, error: refus } = await essai.auth.signInWithPassword({ email: moi.email, password: motDePasse });
  if (refus) {
    if (refus.code === 'invalid_credentials') return repondre({ resultat: 'motdepasse' });
    console.error('supprimer-compte : vérification du mot de passe', refus.code ?? refus.status ?? 'erreur');
    return refus.status === 429 ? repondre({ resultat: 'attendre' }) : repondre({ erreur: 'indisponible' }, 502);
  }
  // Si le compte reste, la session ouverte pour cette vérification ne doit pas rester
  const garderLeCompte = async (reponse: Response) => {
    await essai.auth.signOut({ scope: 'local' }).catch(() => {});
    return reponse;
  };
  if (session.user?.id !== moi.id) return garderLeCompte(repondre({ erreur: 'indisponible' }, 502));

  // Avant le compte : après, les jetons Whoop n'existent plus et on ne pourrait plus rien retirer
  const { data, error } = await db.from('whoop_connexions')
    .select('user_id, access_token, refresh_token, expire_le, connecte_le, derniere_synchro').eq('user_id', moi.id).maybeSingle();
  if (error) {
    console.error('supprimer-compte : lecture de whoop_connexions', error.code);
    return garderLeCompte(repondre({ erreur: 'indisponible' }, 502));
  }
  let whoopRetire = true;
  if (data) {
    try {
      await retirerAcces(db, data as Connexion);
      // Effacée tout de suite : si la suite échoue, un nouvel essai ne redemandera pas à Whoop
      await db.from('whoop_connexions').delete().eq('user_id', moi.id);
    } catch (e) {
      console.error('supprimer-compte : accès Whoop non retiré,', e instanceof Error ? e.message : 'erreur');
      if (corps.sansWhoop !== true) return garderLeCompte(repondre({ resultat: 'whoop' }));
      whoopRetire = false;
    }
  }

  const { error: echec } = await db.auth.admin.deleteUser(moi.id);
  if (echec) {
    console.error('supprimer-compte : suppression impossible', echec.code ?? echec.status ?? 'erreur');
    return garderLeCompte(repondre({ erreur: 'indisponible' }, 502));
  }
  return repondre({ resultat: 'supprime', whoopRetire });
}));
