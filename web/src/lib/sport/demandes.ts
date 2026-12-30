import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { DonneesSport, PlansSport } from "@/lib/types";
import { empreinteSemaine } from "./empreinte";
import { planDeLaSemaine, reorganiser } from "./semaine";

// Ce qu'il faut enregistrer pour le sport.

/**
 * Les semaines à jour : construites si elles manquent, refaites si ce qui a servi à les construire a changé.
 * affiche : le lundi de la semaine montrée à l'écran.
 */
export function majSemaines(d: DonneesSport, aujourdhui: string, affiche: string): PlansSport {
  const lundi = lundiDe(aujourdhui);
  const suivant = ajouterJours(lundi, 7);
  let plansSport = d.plansSport;
  // La suivante, seulement si elle est montrée ou déjà construite : elle dépend de celle-ci
  for (const l of affiche === suivant || d.plansSport[suivant] ? [lundi, suivant] : [lundi]) {
    const empreinte = empreinteSemaine(d, l);
    const gardee = plansSport[l]?.empreinte;
    if (gardee && gardee !== empreinte) plansSport = reorganiser({ ...d, plansSport }, aujourdhui, l);
    plansSport = planDeLaSemaine({ ...d, plansSport }, aujourdhui, l)?.plansSport ?? plansSport;
    // Une semaine venue de l'ancienne appli n'a pas d'empreinte : on la note, sans rien refaire
    if (plansSport[l] && plansSport[l].empreinte !== empreinte) plansSport = { ...plansSport, [l]: { ...plansSport[l], empreinte } };
  }
  return plansSport;
}

/**
 * L'appli a construit ou refait des semaines toute seule, sans que personne ne le demande :
 * « creer » ne remplace jamais celle d'un autre appareil, « ajuster » est daté juste après la version de départ.
 */
export function demandesSemaines(avant: PlansSport, apres: PlansSport, versions: Record<string, string>, aujourdhui: string): DemandeHorsLigne[] {
  return Object.entries(apres).filter(([lundi]) => lundi >= lundiDe(aujourdhui)).flatMap(([cle, valeur]): DemandeHorsLigne[] => {
    if (!avant[cle]) return [{ table: "semaines_sport", action: "creer", cle, valeur }];
    if (avant[cle] === valeur) return [];
    return [{ table: "semaines_sport", action: "ajuster", cle, valeur, quand: new Date((Date.parse(versions[cle] ?? "") || 0) + 1).toISOString() }];
  });
}

/** Un jour de tournoi, ou plus. La semaine se refait ensuite toute seule. */
export function demandeTournoi(tournois: string[], jour: string, joue: boolean): DemandeHorsLigne {
  const autres = tournois.filter((t) => t !== jour);
  return { table: "profils", action: "poser", cle: "tournois", valeur: (joue ? [...autres, jour] : autres).sort() };
}
