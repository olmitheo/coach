// Les deux seuls réglages Supabase de l'appli, publics par nature.
// Écrits en entier : Next.js les remplace pendant le build.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !cle) {
  throw new Error(
    "Il manque NEXT_PUBLIC_SUPABASE_URL ou NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (voir web/.env.example).",
  );
}
if (!cle.startsWith("sb_publishable_")) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY doit commencer par sb_publishable_. Ne mets jamais une clé secrète ici.",
  );
}

export const SUPABASE_URL = url;
export const SUPABASE_CLE = cle;
