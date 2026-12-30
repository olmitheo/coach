import { texteQuantite } from "@/lib/aliments/catalogue";
import { fmt } from "@/lib/calculs/nombres";
import { totalAliments } from "@/lib/calculs/repas";
import type { DonneesMenus, LigneMenu } from "@/lib/types";
import { ingredient, OEUF } from "./base";
import { texteCourses } from "./courses";
import type { Recette } from "./recettes";

/** « 10 min · 620 kcal · 41 g de protéines » */
export function texteTotalRecette(r: Recette, lignes: LigneMenu[]): string {
  const t = totalAliments(lignes.map((l) => ({ alimentId: l.a, mange: l.g })), "mange");
  return `${r.min} min · ${fmt(Math.round(t.kcal))} kcal · ${fmt(Math.round(t.p))} g de protéines`;
}
/** « 180 g », « 2 œufs (120 g) » */
export function texteIngredient(d: Pick<DonneesMenus, "poidsUnites">, l: LigneMenu): string {
  return l.a === OEUF ? `${texteCourses(d, l.a, l.g)} (${fmt(l.g)} g)` : texteQuantite(ingredient(l.a), l.g);
}
