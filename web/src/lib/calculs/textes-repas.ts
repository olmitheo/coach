import { enGrammes, enMesure, portionsPour, texteMesure, texteQuantite, texteUnite, type Portion } from "@/lib/aliments/catalogue";
import type { Aliment, LigneRepas } from "@/lib/types";
import { fmt } from "./nombres";
import { nutriments, type Nutriments } from "./repas";

const kcalArrondies = (a: Aliment, g: number | null | undefined) => fmt(Math.round(nutriments(a, g).kcal));

/** Sous un aliment du journal : la portion et les kcal, ou l'écart avec ce qui était prévu */
export function texteInfo(ligne: LigneRepas, aliment: Aliment | undefined): string {
  if (!aliment) return "";
  if (ligne.mange === null || ligne.mange === undefined)
    return ligne.prevu ? `Prévu ${texteQuantite(aliment, ligne.prevu)} · ${kcalArrondies(aliment, ligne.prevu)} kcal` : "";
  const kcal = `${kcalArrondies(aliment, ligne.mange)} kcal`;
  if (ligne.prevu) {
    const ecart = Math.round(ligne.mange - ligne.prevu);
    return `Prévu ${texteQuantite(aliment, ligne.prevu)} · ${ecart ? `${ecart > 0 ? "+" : "−"}${texteQuantite(aliment, Math.abs(ecart))}` : "✓"} · ${kcal}`;
  }
  return ligne.portion ? `${ligne.portion} · ${kcal}` : kcal;
}

/** « P 12,8 · G 0,1 · L 9,8 g » */
export function texteMacros(n: Nutriments): string {
  const v = (x: number) => fmt(x, x < 10 ? 1 : 0);
  return `P ${v(n.p)} · G ${v(n.g)} · L ${v(n.l)} g`;
}

/** Dans la recherche : les kcal d'une unité (œuf, banane…), sinon pour 100 g ou 100 ml */
export function texteValeurs(a: Aliment, poidsUnites: Record<string, number> = {}): string {
  const u = portionsPour(a, poidsUnites)[0];
  if (u && !["cas", "cac", "pincee"].includes(u.cle)) return `${fmt(Math.round((a.kcal * u.g) / 100))} kcal / ${u.un}`;
  return a.boisson ? `${fmt(Math.round(a.kcal * a.boisson))} kcal / 100 ml` : `${fmt(a.kcal)} kcal / 100 g`;
}

/** Les valeurs complètes d'un aliment, pour 100 g ou 100 ml */
export function texteFiche(a: Aliment): string {
  const d = a.boisson || 1;
  return `Pour 100 ${a.boisson ? "ml" : "g"} : ${fmt(Math.round(a.kcal * d))} kcal, ${fmt(a.p * d, 1)} g de protéines, ${fmt(a.g * d, 1)} g de glucides, ${fmt(a.l * d, 1)} g de lipides.`;
}

/** Le poids en grammes d'un nombre d'unités, ou d'une quantité tapée en g ou en ml */
export const grammesDe = (nombre: number, aliment: Aliment, unite: Portion | null): number =>
  unite ? Math.round(nombre * unite.g * 10) / 10 : enGrammes(nombre, aliment.boisson);

/** « 100 g, soit 141 kcal » */
export function texteApercu(aliment: Aliment, g: number, unite: Portion | null): string {
  return `${unite ? `${texteMesure(g, aliment.boisson)}, soit ` : ""}${fmt(nutriments(aliment, g).kcal)} kcal`;
}

/** « 2 œufs », gardé avec la ligne ; rien pour des grammes */
export const textePortion = (nombre: number, unite: Portion | null): string | null => (unite ? texteUnite(nombre, unite) : null);

/** La quantité dans le champ du journal : « 62,5 » */
export const quantiteTapee = (g: number | null | undefined, aliment: Aliment | undefined): string =>
  g === null || g === undefined ? "" : String(enMesure(g, aliment?.boisson)).replace(".", ",");
