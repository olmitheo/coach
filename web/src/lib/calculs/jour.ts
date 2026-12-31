import type { Flamme, LigneWhoop, Pesee, Profil } from "@/lib/types";
import { majFlamme } from "./flamme";
import { avecMesureWhoop } from "./installation";
import { majParcours } from "./parcours";

type Compte = {
  profil: Profil | null;
  pesees: Pesee[];
  flamme: Flamme | null;
  /** Les jours où l'appli a été ouverte sans réseau : ils comptent pour la flamme */
  ouvertures?: string[];
  whoop?: LigneWhoop[];
};

/**
 * Le compte tel qu'il est ce jour-là : pause finie, palier atteint, nouvelle phase, dépense mesurée par Whoop, flamme.
 * Les écrans l'affichent tout de suite ; synchroniser() l'enregistre.
 */
export function donneesDuJour<C extends Compte>(d: C & { profil: Profil }, aujourdhui: string) {
  const mesure = avecMesureWhoop(d.profil, d.whoop ?? [], aujourdhui);
  const { profil, change } = majParcours({ ...d, profil: mesure }, aujourdhui);
  const jours = (d.ouvertures ?? []).filter((jour) => jour < aujourdhui).sort();
  const flamme = [...jours, aujourdhui].reduce<Flamme | null>(majFlamme, d.flamme) as Flamme;
  return { ...d, profil, flamme, profilChange: change || mesure !== d.profil, flammeChange: flamme !== d.flamme };
}
