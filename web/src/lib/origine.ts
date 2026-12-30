import type { NextRequest } from "next/server";

/** Seules nos propres pages peuvent appeler nos adresses de données : les autres sites sont refusés */
export function vientDeChezNous(demande: NextRequest) {
  const origine = demande.headers.get("origin");
  const hote = demande.headers.get("x-forwarded-host") ?? demande.headers.get("host");
  return !!origine && URL.canParse(origine) && new URL(origine).host === hote;
}
