import { sansAccents } from "@/lib/aliments/recherche";

/** Les mots d'un texte, sans accents ni pluriel : « Œufs crus » donne ['oeuf', 'cru'] */
export function motsDuNom(texte: string): string[] {
  return sansAccents(String(texte)).split(/[^a-z0-9]+/).filter((m) => m.length > 1).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m));
}

const MOTS_IGNORES = new Set(["pas", "de", "du", "des", "le", "la", "les", "un", "une", "je", "aime", "mange", "allergie", "allergique", "intolerance", "intolerant", "intolerante", "aux", "au", "fruit", "tout", "tous", "toute", "sauf", "produit", "et", "ni", "sans", "en", "ma", "mon", "mes", "refuse", "deteste"]);
const RIEN = new Set(["aucun", "aucune", "rien", "non", "neant"]);

export const motUtile = (m: string) => !MOTS_IGNORES.has(m);
/** « aucune », « rien », « aucune allergie » */
export function neDitRien(texte: string): boolean {
  const mots = motsDuNom(texte).filter(motUtile);
  return !texte.trim() || (mots.length > 0 && mots.every((m) => RIEN.has(m)));
}
/** « lait, noix et soja » donne trois morceaux */
export function decouper(texte: string | undefined): string[] {
  return String(texte || "").split(/[,;.\n/]| et | ou /i).filter((m) => !neDitRien(m));
}
