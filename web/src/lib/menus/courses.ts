import { texteQuantite } from "@/lib/aliments/catalogue";
import { fmt } from "@/lib/calculs/nombres";
import type { DonneesMenus, Menus } from "@/lib/types";
import { ingredient, OEUF } from "./base";
import { poidsOeuf } from "./quantites";

export type Article = { a: string; g: number; nom: string };

/** Tout ce qu'il faut pour les repas prévus de la semaine */
export function listeCourses(menus: Menus, lundi: string): Article[] {
  const total: Record<string, number> = {};
  Object.values(menus.semaines[lundi] || {}).forEach((j) => Object.values(j.repas).forEach((m) => (m.lignes ?? []).forEach((l) => { total[l.a] = (total[l.a] || 0) + l.g; })));
  return Object.entries(total).filter(([, g]) => g > 0).map(([a, g]) => ({ a, g, nom: ingredient(a).nom }))
    .sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
}
/** Déjà pris ? Un petit écart (10 %, ou 10 g) ne remet pas l'article « à prendre » */
export function articlePris(pris: number | undefined, voulu: number): boolean {
  return !!pris && pris >= Math.min(voulu * 0.9, voulu - 10);
}
/** « 6 œufs », « 1,2 kg », « 180 g » */
export function texteCourses(d: Pick<DonneesMenus, "poidsUnites">, a: string, g: number): string {
  if (a === OEUF) {
    const n = Math.ceil(g / poidsOeuf(d) - 0.01);
    return `${n} œuf${n > 1 ? "s" : ""}`;
  }
  const aliment = ingredient(a);
  return g >= 1000 ? `${fmt(g / 1000, 2)} ${aliment.boisson ? "L" : "kg"}` : texteQuantite(aliment, g);
}
