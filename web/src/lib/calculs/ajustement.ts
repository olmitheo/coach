import type { Donnees, Profil } from "@/lib/types";
import { calculerPlan, planDuJour } from "./calories";
import { ajouterJours, ecartEnJours } from "./dates";
import { poidsActuel, poidsMoyen7j } from "./poids";
import { KCAL_PAR_KG } from "./reglages";
import { jourBienNote, totalJour } from "./repas";

// Sur les 14 derniers jours : ce que tu as mangé en moyenne, et comment ton poids moyen a bougé.
//   dépense réelle = kcal moyennes par jour − (variation du poids moyen × 7 700 ÷ 14)
const JOURS_AJUSTEMENT = 14;
const JOURS_NOTES_MINIMUM = 10;
export const CHANGEMENT_MAXIMUM = 300; // jamais plus de ±300 kcal d'un coup

export function estimerDepenseReelle(d: Donnees, cle: string) {
  const poidsDebut = poidsMoyen7j(d.pesees, ajouterJours(cle, -JOURS_AJUSTEMENT));
  const poidsFin = poidsMoyen7j(d.pesees, cle);
  if (poidsDebut === null || poidsFin === null) return null;

  // Les 14 jours finis avant aujourd'hui ; les jours à moitié notés ne comptent pas
  let total = 0;
  let joursNotes = 0;
  for (let i = 1; i <= JOURS_AJUSTEMENT; i++) {
    const jour = ajouterJours(cle, -i);
    if (jourBienNote(d, jour)) {
      total += totalJour(d, jour, "mange").kcal;
      joursNotes++;
    }
  }
  if (joursNotes < JOURS_NOTES_MINIMUM) return null;

  const kcalMoyennes = total / joursNotes;
  const variation = poidsFin - poidsDebut; // négatif = perte
  const depense = kcalMoyennes - (variation * KCAL_PAR_KG) / JOURS_AJUSTEMENT;
  return { depense, kcalMoyennes, variation, joursNotes, poidsDebut, poidsFin };
}

export const accepterAjustement = (p: Profil, kcal: number, aujourdhui: string): Profil => ({ ...p, cibleChoisie: undefined, depenseAjustee: { kcal, date: aujourdhui } });

/** Une proposition de nouvel objectif, ou null s'il n'y a rien à proposer cette semaine */
export function propositionAjustement(d: Donnees, aujourdhui: string) {
  if (d.derniereProposition && ecartEnJours(d.derniereProposition, aujourdhui) < 7) return null;
  const estimation = estimerDepenseReelle(d, aujourdhui);
  if (!estimation) return null;

  const plan = planDuJour(d, aujourdhui);
  const ecart = estimation.depense - plan.depense;
  const changement = Math.max(-CHANGEMENT_MAXIMUM, Math.min(CHANGEMENT_MAXIMUM, ecart));
  const nouvelleDepense = Math.round((plan.depense + changement) / 10) * 10;
  // Accepter cette proposition remplace un objectif choisi avec le coach
  const nouveauPlan = calculerPlan(
    accepterAjustement(d.profil, nouvelleDepense, aujourdhui),
    poidsActuel(d.profil, d.pesees, aujourdhui).kg, aujourdhui,
  );
  if (Math.abs(nouveauPlan.cible - plan.cible) < 50) return null; // l'objectif actuel est déjà juste
  return {
    ...estimation, nouvelleDepense, limite: Math.abs(changement) < Math.abs(ecart),
    ancienneCible: plan.cible, nouvelleCible: nouveauPlan.cible,
  };
}
export type PropositionAjustement = NonNullable<ReturnType<typeof propositionAjustement>>;
