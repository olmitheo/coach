import type { Pesee, Profil } from "@/lib/types";
import { ajouterJours } from "./dates";
import { OBJECTIFS } from "./reglages";

/** Moyenne des pesées des 7 derniers jours (jour donné compris). null si aucune. */
export function poidsMoyen7j(pesees: Pesee[], cle: string): number | null {
  const debut = ajouterJours(cle, -6);
  const fenetre = pesees.filter((p) => p.date >= debut && p.date <= cle);
  if (!fenetre.length) return null;
  return fenetre.reduce((total, p) => total + p.kg, 0) / fenetre.length;
}

/** Le poids utilisé pour les calculs : moyenne 7 jours, sinon dernière pesée, sinon le profil */
export function poidsActuel(profil: Profil, pesees: Pesee[], aujourdhui: string): { kg: number; source: string } {
  const moyenne = poidsMoyen7j(pesees, aujourdhui);
  if (moyenne !== null) return { kg: moyenne, source: "moyenne sur 7 jours" };
  const triees = pesees.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (triees.length) return { kg: triees[triees.length - 1].kg, source: "dernière pesée" };
  return { kg: profil.poids, source: "poids de départ" };
}

export function objectifAvecPoids(profil: Profil): boolean {
  return Boolean(OBJECTIFS[profil.objectif]?.poids);
}

export function poidsViseAtteint(profil: Profil, poids: number): boolean {
  if (!objectifAvecPoids(profil) || !profil.poidsVise) return false;
  if (profil.objectif === "masse") return poids >= profil.poidsVise - 0.001;
  return poids <= profil.poidsVise + 0.001;
}
