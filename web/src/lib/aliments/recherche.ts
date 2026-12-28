import type { Aliment } from "@/lib/types";
import { sansAccents } from "./accents";
import { tousLesAliments } from "./catalogue";

export { sansAccents };

const enMots = (texte: string) => sansAccents(texte).replace(/[^a-z0-9%]+/g, " ");

// Les noms préparés pour la recherche, gardés à part pour ne jamais modifier les aliments reçus
const NOMS = new WeakMap<Aliment, { nom: string; complet: string }>();
function nomsDe(a: Aliment) {
  let n = NOMS.get(a);
  if (!n) {
    const nom = ` ${enMots(a.nom)}`;
    n = { nom, complet: `${nom} ${enMots(a.nomCiqual || "")}` };
    NOMS.set(a, n);
  }
  return n;
}

/**
 * Chaque mot tapé doit être le début d'un mot du nom : « riz » ne trouve pas « chorizo ».
 * On cherche aussi dans le nom Ciqual complet. Les aliments de l'utilisateur passent devant.
 */
export function chercherAliments(texte: string, perso: Aliment[] = [], limite = 60): Aliment[] {
  const mots = sansAccents(texte).split(/[^a-z0-9%]+/).filter(Boolean);
  if (!mots.length) return [];
  const trouves: { a: Aliment; score: number }[] = [];
  for (const a of tousLesAliments(perso)) {
    const { nom, complet } = nomsDe(a);
    if (!mots.every((m) => complet.includes(` ${m}`))) continue;
    let score = 0;
    if (nom.startsWith(` ${mots[0]}`)) score -= 100;
    if (!mots.every((m) => nom.includes(` ${m}`))) score += 30; // trouvé seulement dans le nom Ciqual
    if (!a.source) score -= 50;
    score += nom.length / 10;
    trouves.push({ a, score });
  }
  return trouves.sort((x, y) => x.score - y.score).slice(0, limite).map((t) => t.a);
}
