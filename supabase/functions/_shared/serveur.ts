// ============================================================
// Ce que toutes les fonctions de la nouvelle appli vérifient avant de répondre
// ============================================================
// Seul le serveur de l'appli (Next.js) et la tâche planifiée appellent ces fonctions, jamais un navigateur :
// un appel avec une origine est donc refusé. La vraie protection reste la session, vérifiée ici.
import { createClient } from 'npm:@supabase/supabase-js@2';

export const repondre = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// La clé du serveur : le nouveau format si le projet l'a, sinon l'ancien. Elle ne sort jamais d'ici.
function cleServeur(): string {
  try {
    const cle = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    if (typeof cle === 'string' && cle) return cle;
  } catch (_e) { /* ancien format */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

// Accès « serveur » à la base : il ignore la RLS, chaque requête doit donc filtrer sur la personne
export function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, cleServeur(), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
export type Db = ReturnType<typeof admin>;

// La personne connectée, d'après son jeton de session. null : pas de session valable.
export async function quiAppelle(db: Db, req: Request): Promise<string | null> {
  const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jeton) return null;
  const { data } = await db.auth.getUser(jeton);
  return data.user?.id ?? null;
}

type Corps = Record<string, unknown>;
// Entoure une fonction : POST seulement, jamais depuis un navigateur, et un corps lisible
export function servir(traiter: (req: Request, corps: Corps) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.headers.get('Origin')) return repondre({ erreur: 'origine' }, 403);
    if (req.method !== 'POST') return repondre({ erreur: 'méthode' }, 405);
    let corps: Corps = {};
    try {
      const lu = await req.json();
      if (lu && typeof lu === 'object' && !Array.isArray(lu)) corps = lu;
    } catch (_e) { /* corps vide */ }
    return traiter(req, corps);
  };
}
