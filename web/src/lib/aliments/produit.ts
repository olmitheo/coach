import { fmt } from "@/lib/calculs/nombres";
import type { Aliment, Unite } from "@/lib/types";
import { sansAccents } from "./accents";
import { UNITES } from "./liste";

// Un produit créé ou recopié d'une étiquette : les contrôles, puis l'aliment tel qu'il sera gardé.

export type TypeProduit = "aliment" | "boisson" | "complement";
export type Valeurs = { kcal: number | null; p: number | null; g: number | null; l: number | null };
/** Ce que le formulaire contient */
export type Produit = Valeurs & {
  nom: string;
  marque: string;
  type: TypeProduit;
  /** La portion, la canette ou la dose, en g ou en ml */
  portion: number | null;
  /** Choisie dans la liste des compléments (« barre ») */
  sorte?: string;
  code?: string;
  /** « 1 barre (40 g) », lu sur Open Food Facts */
  portionTexte?: string;
  /** Les calories viennent des kJ */
  depuisKj?: boolean;
  /** Cherché sur Open Food Facts, sans le trouver */
  absent?: boolean;
  origine: "off" | "etiquette";
};

export const SORTES_COMPLEMENTS = { whey: "Whey", caseine: "Caséine", gainer: "Gainer", barre: "Barre protéinée", bcaa: "BCAA", autre: "Autre" };

/** Ce qui est impossible est refusé. Renvoie le problème, ou null. */
export function erreurAliment(v: Valeurs & { nom: string }): string | null {
  if (!v.nom || v.kcal === null) return "Indique au moins le nom et les calories.";
  if (v.kcal < 0 || v.kcal > 900) return "Les calories pour 100 g doivent être entre 0 et 900.";
  const macros = [v.p ?? 0, v.g ?? 0, v.l ?? 0];
  if (macros.some((x) => x < 0 || x > 100)) return "Protéines, glucides et lipides : entre 0 et 100 g.";
  if (macros.reduce((t, x) => t + x, 0) > 101) return "Protéines, glucides et lipides dépassent 100 g pour 100 g : vérifie l’étiquette.";
  return null;
}

export function erreurProduit(p: Produit): string | null {
  const probleme = erreurAliment(p);
  if (probleme) return probleme;
  if (p.portion !== null && !(p.portion > 0 && p.portion <= 2000)) return "La portion doit être entre 1 et 2000.";
  if (p.type === "complement" && p.portion === null) return "Indique la taille d’une dose, écrite sur l’étiquette.";
  return null;
}

/** Ce qui paraît bizarre, sans l'interdire : valeurs manquantes, ou qui ne vont pas ensemble */
export function remarquesValeurs(v: Valeurs & { depuisKj?: boolean }, type?: string | null): string[] {
  const r: string[] = [];
  const noms = { kcal: "les calories", p: "les protéines", g: "les glucides", l: "les lipides" };
  const cles = Object.keys(noms) as (keyof typeof noms)[];
  const manquent = cles.filter((k) => v[k] === null);
  if (manquent.length) r.push(`Il manque ${manquent.map((k) => noms[k]).join(", ")}.`);
  if (cles.some((k) => (v[k] ?? 0) < 0)) r.push("Une valeur est négative.");
  if (v.depuisKj) r.push("Les calories ont été calculées à partir des kJ.");
  const [kcal, p, g, l] = [v.kcal ?? 0, v.p ?? 0, v.g ?? 0, v.l ?? 0];
  if (!manquent.length) {
    const calcul = p * 4 + g * 4 + l * 9;
    const ecart = Math.abs(kcal - calcul);
    // Dans une boisson, les kcal en plus peuvent venir de l'alcool : ce n'est pas une erreur
    if (ecart > Math.max(25, 0.15 * Math.max(kcal, calcul)) && !(type === "boisson" && kcal > calcul))
      r.push(`Les calories (${fmt(kcal)} kcal) ne collent pas avec protéines × 4 + glucides × 4 + lipides × 9 (environ ${fmt(Math.round(calcul))} kcal).`);
    if (p + g + l > 101) r.push("Protéines, glucides et lipides font plus de 100 g pour 100 g.");
  }
  if (kcal > 900) r.push("Plus de 900 kcal pour 100 g, c’est impossible.");
  return r;
}

/** « 1 barre (40 g) » → une barre de 40 g. Sans nom lisible : « portion ». */
export function unitePortion(g: number, texte = ""): Unite {
  const m = /^\s*1\s+([a-zà-ÿ’' -]{2,20}?)\s*(\(|=|de\s|\d|$)/i.exec(texte);
  const nom = m && !/^(portion|serving|g|gr|ml)$/i.test(m[1].trim()) ? m[1].trim().toLowerCase() : "portion";
  return { cle: "portion", un: nom, plusieurs: /[sxz]$/.test(nom) ? nom : nom.replace(/^(\S+)/, "$1s"), g };
}

const uniteCourante = (cle: string): Unite => ({ cle, un: UNITES[cle][0], plusieurs: UNITES[cle][1], g: UNITES[cle][2] });

function unitesDe(p: Produit, ancienne?: Unite): Unite[] {
  const portion = p.portion ? unitePortion(p.portion, p.portionTexte ?? (ancienne ? `1 ${ancienne.un}` : "")) : null;
  if (p.type === "complement" && portion) {
    const barre = p.sorte === "barre" || /\bbarres?\b/i.test(`${portion.un} ${p.nom}`);
    return [{ ...portion, ...(barre ? { un: "barre", plusieurs: "barres" } : { un: "dose", plusieurs: "doses" }) }];
  }
  if (p.type !== "boisson") return portion ? [portion] : [];
  // Toutes les contenances habituelles ; un alcool fort (beaucoup de kcal, presque sans macros) commence par le shot
  const fort = (p.kcal ?? 0) >= 150 && (p.p ?? 0) + (p.g ?? 0) + (p.l ?? 0) < 5;
  const habituelles = (fort ? ["shot", "verre"] : ["verre", "canette", "demi", "pinte", "verreVin", "tasse", "shot"]).map(uniteCourante);
  if (!portion) return habituelles;
  if (portion.g === 330) Object.assign(portion, { un: "canette", plusieurs: "canettes" });
  return [portion, ...habituelles.filter((u) => u.g !== portion.g)];
}

/** L'aliment à garder. existant : celui que l'on corrige. À appeler après erreurProduit(). */
export function alimentDepuisProduit(p: Produit, id: string, existant?: Aliment): Aliment {
  const unites = unitesDe(p, existant?.unites?.find((u) => u.cle === "portion"));
  const marqueDite = !p.marque || sansAccents(p.nom).includes(sansAccents(p.marque));
  return {
    ...existant,
    id,
    nom: marqueDite ? p.nom : `${p.nom} (${p.marque})`,
    kcal: p.kcal ?? 0, p: p.p ?? 0, g: p.g ?? 0, l: p.l ?? 0,
    marque: p.marque || undefined,
    code: p.code,
    origine: p.origine,
    boisson: p.type === "boisson" ? 1 : undefined, // l'étiquette est déjà pour 100 ml
    type: p.type === "complement" ? "complement" : undefined,
    unites: unites.length ? unites : undefined,
  };
}

/** Le formulaire rempli avec un aliment déjà gardé */
export const produitDepuisAliment = (a: Aliment): Produit => ({
  nom: a.nom, marque: a.marque ?? "", kcal: a.kcal, p: a.p, g: a.g, l: a.l, code: a.code,
  type: a.type === "complement" ? "complement" : a.boisson ? "boisson" : "aliment",
  portion: a.unites?.find((u) => u.cle === "portion")?.g ?? null,
  origine: a.origine === "off" ? "off" : "etiquette",
});
