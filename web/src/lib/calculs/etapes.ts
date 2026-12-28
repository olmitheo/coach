import type { Parcours, Phase, Profil } from "@/lib/types";
import { ajouterJours } from "./dates";

// Où en est le parcours à une date : pause, maintien entre deux phases, reprise, phase en cours.

export function enPause(p: Profil, date: string): boolean {
  const pause = p.pause;
  return !!pause && date >= pause.debut && (!pause.fin || date <= pause.fin);
}

export function enMaintienPrevu(p: Profil, date: string): boolean {
  const m = p.parcours?.maintien;
  return !!m && date >= m.debut && date <= m.fin;
}

export function enReprise(p: Profil, date: string): boolean {
  const r = p.reprise;
  return !!r && date >= r.debut && date <= r.fin;
}

export function clePourParcours(p: Profil): string {
  return `${p.objectif}|${p.poidsVise}`;
}

export function parcoursActif(p: Profil): p is Profil & { parcours: Parcours } {
  return !!(p.parcours && p.objectif === "perte" && p.parcours.cle === clePourParcours(p));
}

export type ModeCalories = "normal" | "pause" | "maintien" | "atteint";

/** « pause », « maintien » et « atteint » : on mange à sa dépense */
export function modeCalories(p: Profil, date: string): ModeCalories {
  if (enPause(p, date)) return "pause";
  if (enMaintienPrevu(p, date)) return "maintien";
  if (parcoursActif(p) && p.parcours.atteint) return "atteint";
  return "normal";
}

export function finPhase(phase: Phase): string {
  return ajouterJours(phase.debut, phase.semaines * 7 + (phase.prolongation || 0));
}

/** Le numéro de phase, pour varier les séances (1 hors perte de poids) */
export function numeroPhase(p: Profil): number {
  return parcoursActif(p) ? p.parcours.phase.numero : 1;
}
