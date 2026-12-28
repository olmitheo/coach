import type { Etape } from "@/lib/calculs/questions";
import type { ObjectifId } from "@/lib/types";

/** La question de chaque écran de l'installation, et ce qui l'explique */
export function titresEtape(etape: Etape, objectif: ObjectifId): [string, string?] {
  switch (etape) {
    case "objectif": return ["Quel est ton objectif ?", "Tu pourras le changer plus tard."];
    case "epreuve":
      return objectif === "evenement"
        ? ["Ton événement", "Pour préparer ta course ou ta compétition."]
        : ["Ton sport", "Pour savoir ce que tu veux améliorer."];
    case "profil": return ["Parle-nous de toi", "Ces données servent à calculer tes besoins en calories."];
    case "activite": return ["Ton activité", "Pour estimer ce que tu dépenses chaque jour."];
    case "poids": return ["Où veux-tu arriver ?"];
    case "seances": return ["Tes séances", "Choisis les jours où tu veux t’entraîner. Garde au moins un jour de repos."];
    case "preferences":
      return ["Ce que tu aimes", "L’appli te proposera plus de séances de ce que tu aimes. Ce que tu n’aimes pas trop reste au minimum utile, en version courte, pour éviter les blessures."];
    case "recap": return ["Ton programme est prêt"];
  }
}
