// ============================================================
// Quels sites ont le droit d'appeler les fonctions (CORS)
// ============================================================
// Le navigateur bloque les autres sites, et on les refuse ici aussi. Un programme peut mentir sur son
// origine : la vraie protection reste la vérification de la connexion, faite dans chaque fonction.
// Pour ajouter une adresse (Vercel, plus tard), sans toucher au code : la variable ORIGINES_PERMISES
// dans les secrets Supabase. Exemple : https://coach.vercel.app (plusieurs : séparées par des virgules).
const ORIGINE_APPLI = 'https://olmitheo.github.io';

export function originesPermises(): string[] {
  const ajoutees = (Deno.env.get('ORIGINES_PERMISES') || '').split(',')
    .map((o) => o.trim().replace(/\/+$/, '')).filter((o) => /^https?:\/\/[^/*\s]+$/.test(o)); // jamais « * »
  return [ORIGINE_APPLI, ...ajoutees];
}

type Traiter = (req: Request) => Response | Promise<Response>;

// Entoure une fonction : répond à la question du navigateur (OPTIONS), refuse les autres sites,
// et ajoute les en-têtes à la réponse. Sans origine (la tâche Cron), l'appel passe.
export function avecCors(traiter: Traiter): Traiter {
  return async (req) => {
    const origine = req.headers.get('Origin');
    if (origine && !originesPermises().includes(origine)) {
      return new Response(JSON.stringify({ erreur: 'origine' }), {
        status: 403, headers: { 'Content-Type': 'application/json', Vary: 'Origin' }
      });
    }
    const reponse = req.method === 'OPTIONS' ? new Response('ok') : await traiter(req);
    reponse.headers.set('Vary', 'Origin'); // la réponse dépend du site qui demande
    if (origine) {
      reponse.headers.set('Access-Control-Allow-Origin', origine);
      reponse.headers.set('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
      reponse.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    }
    return reponse;
  };
}
