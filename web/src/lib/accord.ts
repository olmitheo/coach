// L'accord pour les données de santé, et celui pour Whoop. Chacun se donne et se retire à part.
// Texte changé (nouvelle donnée, nouvel usage) : changer la version, l'accord sera redemandé.

export const VERSIONS_ACCORD = { sante: "2026-12-31", whoop: "2026-12-31" } as const;
export type TypeAccord = keyof typeof VERSIONS_ACCORD;

/** absent : jamais donné, ou donné pour un ancien texte */
export type EtatAccord = "donne" | "absent" | "retire";

/** La dernière décision compte */
export function etatAccord(type: TypeAccord, derniere: { version: string; accorde: boolean } | null): EtatAccord {
  if (!derniere) return "absent";
  if (!derniere.accorde) return "retire";
  return derniere.version === VERSIONS_ACCORD[type] ? "donne" : "absent";
}

/** Ces pages marchent sans accord : elles servent à le donner, à récupérer ses données ou à tout supprimer */
export const PAGES_SANS_ACCORD = ["/accord", "/nouveau-mot-de-passe", "/profil/supprimer"];
