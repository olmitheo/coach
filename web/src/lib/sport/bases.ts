import type { Ressenti, Seance } from "@/lib/types";

export const RESSENTIS: Record<Ressenti, string> = { facile: "Facile", correct: "Normal", difficile: "Dur" };

export function seanceRealisee(s: Seance): boolean {
  return s.statut !== "pas-faite";
}
