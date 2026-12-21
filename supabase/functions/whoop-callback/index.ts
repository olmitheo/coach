// ============================================================
// whoop-callback : Whoop renvoie ici après « Autoriser »
// ============================================================
// Déployée SANS vérification du jeton Supabase (Whoop n'en envoie pas).
// La sécurité vient du paramètre « state » : un code à usage unique, valable 10 minutes,
// créé par la fonction « whoop » pour TON compte. Sans lui, la connexion est refusée.
import { admin, demanderJetons, REDIRECT_URI, RETOURS_PERMIS } from '../_shared/whoop.ts';

const DUREE_ETAT_MS = 10 * 60 * 1000;

function renvoyer(retour: string, resultat: string) {
  const base = RETOURS_PERMIS.includes(retour) ? retour : RETOURS_PERMIS[0];
  return new Response(null, { status: 302, headers: { Location: `${base}?whoop=${resultat}#profil` } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const etat = url.searchParams.get('state') || '';
  const code = url.searchParams.get('code') || '';
  const db = admin();

  // 1. Le state : il doit exister, ne pas avoir expiré, et il ne sert qu'une fois
  if (!etat || etat.length < 20) return renvoyer('', 'refuse');
  const { data: ligne } = await db.from('whoop_etats').select('user_id, retour, cree_le').eq('etat', etat).maybeSingle();
  await db.from('whoop_etats').delete().eq('etat', etat);
  if (!ligne) return renvoyer('', 'refuse');
  if (Date.now() - new Date(ligne.cree_le).getTime() > DUREE_ETAT_MS) return renvoyer(ligne.retour, 'expire');

  // 2. L'utilisateur a refusé sur la page Whoop
  if (url.searchParams.get('error') || !code) return renvoyer(ligne.retour, 'annule');

  // 3. Le code contre les jetons, gardés seulement dans la table protégée
  try {
    const j = await demanderJetons({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI });
    const { error } = await db.from('whoop_connexions').upsert({
      user_id: ligne.user_id,
      access_token: j.access_token,
      refresh_token: j.refresh_token ?? null,
      expire_le: new Date(Date.now() + j.expires_in * 1000).toISOString(),
      connecte_le: new Date().toISOString(),
      derniere_synchro: null
    });
    if (error) throw new Error(`enregistrement impossible (${error.code})`);
    return renvoyer(ligne.retour, 'connecte');
  } catch (e) {
    console.error('whoop-callback :', e instanceof Error ? e.message : 'erreur');
    return renvoyer(ligne.retour, 'erreur');
  }
});
