// ============================================================
// compte : supprimer définitivement son propre compte
// ============================================================
// - réservée à la personne connectée : on supprime le compte du jeton, jamais un autre ;
// - il faut envoyer le mot SUPPRIMER, tapé dans l'appli ;
// - toutes les tables sont liées au compte (on delete cascade) : ses données partent avec lui.
import { admin } from '../_shared/whoop.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const repondre = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return repondre({ erreur: 'methode' }, 405);
  const db = admin();
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: qui } = jeton ? await db.auth.getUser(jeton) : { data: { user: null } };
  const user = qui?.user;
  if (!user) return repondre({ erreur: 'non_connecte' }, 401);

  let envoi: { action?: unknown; confirmation?: unknown } = {};
  try { envoi = (await req.json()) || {}; } catch (_e) { /* refusé juste après */ }
  if (envoi.action !== 'supprimer' || envoi.confirmation !== 'SUPPRIMER') return repondre({ erreur: 'confirmation' }, 400);

  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) {
    console.error('compte : suppression impossible', error.status ?? 'erreur');
    return repondre({ erreur: 'indisponible' }, 502);
  }
  return repondre({ supprime: true });
});
