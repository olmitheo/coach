import type { Flamme } from "@/lib/types";
import { ecartEnJours } from "./dates";

// La flamme : les jours d'affilée où l'appli a été ouverte. Un joker gagné tous les 7 jours (2 au plus)
// protège un jour manqué. Sans joker, elle repart à 1 ; le record, lui, reste.
export const JOKERS_MAXIMUM = 2;

/** La flamme après une ouverture ce jour-là. Renvoie la même si le jour est déjà compté. */
export function majFlamme(flamme: Flamme | null | undefined, jour: string): Flamme {
  if (flamme?.dernier && flamme.dernier >= jour) return flamme;
  const f: Flamme = { ...(flamme || { serie: 0, record: 0, jokers: 0, dernier: null }), message: null };

  const manques = f.dernier ? ecartEnJours(f.dernier, jour) - 1 : 0; // jours sans ouvrir l'appli
  if (!f.dernier || f.serie === 0) {
    f.serie = 1;
  } else if (manques === 0) {
    f.serie += 1;
  } else if (manques <= f.jokers) {
    f.jokers -= manques;
    f.serie += 1;
    f.message = { type: "joker", jokers: manques, date: jour };
  } else {
    f.message = { type: "repart", ancienne: f.serie, date: jour };
    f.serie = 1;
  }
  if (f.serie % 7 === 0 && f.jokers < JOKERS_MAXIMUM) {
    f.jokers += 1;
    if (!f.message) f.message = { type: "gagne", date: jour };
  }
  f.record = Math.max(f.record, f.serie);
  f.dernier = jour;
  return f;
}
