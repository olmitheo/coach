import type { LienCarte } from "@/components/carte";
import { CarteJournee } from "@/components/repas/carte-journee";
import type { Plan } from "@/lib/calculs/calories";
import { totalJour } from "@/lib/calculs/repas";
import type { Aliment, Journal } from "@/lib/types";

type Props = { plan: Plan; journal: Journal; perso: Aliment[]; aujourdhui: string; lien: LienCarte };

/** Chargée après le reste de l'accueil : elle a besoin de la grande table des aliments */
export function CarteCalories({ plan, journal, perso, aujourdhui, lien }: Props) {
  return <CarteJournee plan={plan} mange={totalJour({ journal, aliments: perso }, aujourdhui, "mange")} lien={lien} />;
}
