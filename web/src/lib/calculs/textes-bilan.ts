import type { Bilan } from "./bilan";
import { fmt } from "./nombres";

// Les phrases du bilan, les mêmes que l'ancienne appli.

export function phrasePoids(b: Bilan): string {
  if (!b.poids) return "Aucune pesée cette semaine.";
  const pesees = `${b.poids.nombre} pesée${b.poids.nombre > 1 ? "s" : ""} cette semaine.`;
  if (b.variation === null || !b.poidsAvant) return `${pesees} Pas de pesée la semaine d’avant.`;
  const avant = `par rapport à la semaine d’avant (${fmt(b.poidsAvant.kg, 1)} kg).`;
  if (Math.abs(b.variation) < 0.05) return `${pesees} Stable ${avant}`;
  return `${pesees} ${b.variation > 0 ? "+" : "−"}${fmt(Math.abs(b.variation), 1)} kg ${avant}`;
}

/** Ce que tu as mangé, comparé à l'objectif. null : aucun jour bien rempli. */
export function phraseKcal(b: Bilan): string | null {
  if (b.kcalMoyennes === null) return null;
  const ecart = b.kcalMoyennes - b.plan.cible;
  if (Math.abs(ecart) <= 100) return "Tu es proche de ton objectif, les jours où tu as noté tes repas.";
  return ecart < 0
    ? `En moyenne ${fmt(-ecart)} kcal sous ton objectif, les jours notés.`
    : `En moyenne ${fmt(ecart)} kcal au-dessus de ton objectif, les jours notés.`;
}
