import { mesurerDepense } from "@/lib/sport/whoop";
import type { LigneWhoop, Profil } from "@/lib/types";
import { calculerPlan, depenseWhoopValable, type SourceDepense } from "./calories";

/**
 * Pendant et à la fin de l'installation : reprend tout de suite la mesure Whoop (14 derniers jours,
 * au moins 7 journées complètes), sans attendre la synchronisation suivante.
 * L'ancienne appli repartait de la formule après « Recommencer l'installation » : différence voulue.
 */
export function avecMesureWhoop<P extends Pick<Profil, "depenseWhoop">>(profil: P, lignes: LigneWhoop[], aujourdhui: string): P {
  const depenseWhoop = mesurerDepense(profil, lignes, aujourdhui);
  return depenseWhoop === profil.depenseWhoop ? profil : { ...profil, depenseWhoop };
}

export type OrigineDepense = {
  source: SourceDepense;
  /** La dépense utilisée, en kcal par jour */
  kcal: number;
  /** Ce que donnerait la formule, pour comparer */
  formule: number;
  /** Whoop : le nombre de journées mesurées */
  jours?: number;
  /** Whoop : la dernière journée mesurée. Ajustement : le jour où il a été accepté. */
  date?: string;
};

/** D'où vient la dépense utilisée, pour l'afficher à côté du chiffre */
export function origineDepense(profil: Profil, poids: number, aujourdhui: string): OrigineDepense {
  const { source, depense: kcal, depenseFormule: formule } = calculerPlan(profil, poids, aujourdhui);
  if (source === "ajustement") return { source, kcal, formule, date: profil.depenseAjustee?.date };
  if (source !== "whoop") return { source, kcal, formule };
  const mesure = depenseWhoopValable(profil, aujourdhui);
  return { source, kcal, formule, jours: mesure?.jours, date: mesure?.derniere };
}
