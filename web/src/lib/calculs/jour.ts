import type { Flamme, Pesee, Profil } from "@/lib/types";
import { majFlamme } from "./flamme";
import { majParcours } from "./parcours";

type Compte = { profil: Profil | null; pesees: Pesee[]; flamme: Flamme | null };

/**
 * Le compte tel qu'il est ce jour-là : pause finie, palier atteint, nouvelle phase, flamme.
 * Les écrans l'affichent tout de suite ; avancerLeJour() l'enregistre.
 */
export function donneesDuJour<C extends Compte>(d: C & { profil: Profil }, aujourdhui: string) {
  const { profil, change } = majParcours(d, aujourdhui);
  const flamme = majFlamme(d.flamme, aujourdhui);
  return { ...d, profil, flamme, profilChange: change, flammeChange: flamme !== d.flamme };
}
