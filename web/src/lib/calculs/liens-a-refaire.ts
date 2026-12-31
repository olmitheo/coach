import { ajouterJours, jourSemaine } from "./dates";

// À part de liens.ts, qui amène la table des aliments : l'écran Suivi ne doit pas la charger.

/** Le calcul se fait une fois par semaine : le dimanche, après 7 jours, ou quand l'historique Whoop arrive */
export function liensARefaire(liens: { date?: string; historique?: string | null } | null | undefined, whoopHistorique: string | null | undefined, aujourdhui: string): boolean {
  const dernier = liens?.date;
  if (!dernier) return true;
  if (whoopHistorique && liens.historique !== whoopHistorique) return true;
  return (jourSemaine(aujourdhui) === 6 && dernier !== aujourdhui) || dernier <= ajouterJours(aujourdhui, -7);
}
