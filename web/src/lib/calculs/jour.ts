import type { Flamme, Pesee, Profil } from "@/lib/types";
import { majFlamme } from "./flamme";
import { majParcours } from "./parcours";

type Compte = {
  profil: Profil | null;
  pesees: Pesee[];
  flamme: Flamme | null;
  /** Les jours où l'appli a été ouverte sans réseau : ils comptent pour la flamme */
  ouvertures?: string[];
};

/**
 * Le compte tel qu'il est ce jour-là : pause finie, palier atteint, nouvelle phase, flamme.
 * Les écrans l'affichent tout de suite ; synchroniser() l'enregistre.
 */
export function donneesDuJour<C extends Compte>(d: C & { profil: Profil }, aujourdhui: string) {
  const { profil, change } = majParcours(d, aujourdhui);
  const jours = (d.ouvertures ?? []).filter((jour) => jour < aujourdhui).sort();
  const flamme = [...jours, aujourdhui].reduce<Flamme | null>(majFlamme, d.flamme) as Flamme;
  return { ...d, profil, flamme, profilChange: change, flammeChange: flamme !== d.flamme };
}
