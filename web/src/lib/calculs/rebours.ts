import type { Donnees, Pesee, Profil } from "@/lib/types";
import { planDuJour } from "./calories";
import { ecartEnJours } from "./dates";
import { objectifAvecPoids, poidsActuel } from "./poids";

// À part du bilan : lui a besoin de la grande table des aliments, pas Suivi.

/** Le départ de l'objectif : noté à l'installation. Pour un profil plus ancien : la première pesée. */
function debutObjectif(p: Profil, pesees: Pesee[], aujourdhui: string): Pesee {
  if (p.debut) return p.debut;
  const triees = pesees.slice().sort((a, b) => a.date.localeCompare(b.date));
  return triees.length ? { date: triees[0].date, kg: triees[0].kg } : { date: aujourdhui, kg: p.poids };
}

/** « Semaine 3 sur 12 », « encore 4,2 kg » (null si l'objectif n'a pas de poids visé) */
export function compteARebours(d: Pick<Donnees, "profil" | "pesees">, aujourdhui: string) {
  const p = d.profil;
  if (!objectifAvecPoids(p) || !p.poidsVise) return null;
  const debut = debutObjectif(p, d.pesees, aujourdhui);
  const actuel = poidsActuel(p, d.pesees, aujourdhui).kg;
  const reste = p.objectif === "masse" ? p.poidsVise - actuel : actuel - p.poidsVise; // ce qu'il reste à faire
  const total = Math.abs(p.poidsVise - debut.kg); // tout le chemin
  const fait = Math.max(0, Math.min(1, total ? 1 - Math.max(0, reste) / total : 1));
  const semaine = Math.max(1, Math.floor(ecartEnJours(debut.date, aujourdhui) / 7) + 1);
  if (reste <= 0.05) return { atteint: true as const, semaine, debut, fait: 1, actuel };

  // Semaines restantes : d'après le rythme choisi, depuis le poids moyen d'aujourd'hui
  const plan = planDuJour(d, aujourdhui);
  const restantes = plan.semaines || Math.ceil(reste / Math.max(0.1, Math.abs(plan.variationParSemaine)));
  return { atteint: false as const, semaine, totalSemaines: semaine - 1 + Math.max(1, restantes), reste, debut, fait, actuel, dateFin: plan.dateFin };
}
