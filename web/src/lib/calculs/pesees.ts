import type { Pesee } from "@/lib/types";
import { lireNombre } from "./nombres";

/** Une pesée tapée à la main : { date, kg }, ou le message à afficher */
export function lirePesee(date: string, kgTape: string, aujourdhui: string): Pesee | string {
  const kg = lireNombre(kgTape);
  if (!date || date > aujourdhui) return "Choisis une date passée ou aujourd’hui.";
  if (kg === null || kg < 30 || kg > 300) return "Le poids doit être entre 30 et 300 kg.";
  return { date, kg: Math.round(kg * 10) / 10 };
}
