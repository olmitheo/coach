import { fmt } from "@/lib/calculs/nombres";
import type { Aliment, Unite } from "@/lib/types";
import { CIQUAL } from "./ciqual";
import { LISTE_ALIMENTS, LISTE_BOISSONS, UNITES, type LigneListe } from "./liste";
import { PLATS_RESTAURANT } from "./restaurant";

// Toutes les valeurs viennent de la table Ciqual 2025, pour 100 g.

const CIQUAL_PAR_CODE = new Map(CIQUAL.map((a) => [a[0], a]));

function alimentCiqual(code: string, nom?: string): Aliment {
  const ligne = CIQUAL_PAR_CODE.get(code);
  if (!ligne) throw new Error(`Code Ciqual inconnu : ${code}`);
  const [id, nomCiqual, kcal, p, g, l] = ligne;
  return { id, nom: nom || nomCiqual, nomCiqual, kcal, p, g, l, source: "ciqual" };
}

function alimentListe([nom, code, unites]: LigneListe, densite: number | null = null, zero = false): Aliment {
  const a = alimentCiqual(`c${code}`, nom);
  if (densite) a.boisson = densite;
  if (zero) Object.assign(a, { kcal: 0, p: 0, g: 0, l: 0 });
  a.unites = (unites || "").split(",").map((x) => x.trim()).filter(Boolean).map((morceau) => {
    const [cle, poids] = morceau.split(/\s+/);
    const [un, plusieurs, g, affichage] = UNITES[cle];
    return { cle, un, plusieurs, affichage, g: Math.round((poids ? Number(poids) : g) * (densite || 1) * 10) / 10 };
  });
  return a;
}

export const BOISSONS = LISTE_BOISSONS.map((b) => ({
  nom: b.groupe,
  liste: b.liste.map((x) => alimentListe(x, b.densite || 1, b.zero)),
}));
export const ALIMENTS_LISTE: Aliment[] = LISTE_ALIMENTS.map((x) => alimentListe(x)).concat(BOISSONS.flatMap((b) => b.liste));

const ALIMENTS_RESTAURANT: Aliment[] = PLATS_RESTAURANT.map((plat) => {
  const total = { poids: 0, kcal: 0, p: 0, g: 0, l: 0 };
  plat.composants.forEach(([code, grammes]) => {
    const a = alimentCiqual(code);
    total.poids += grammes;
    total.kcal += (a.kcal * grammes) / 100;
    total.p += (a.p * grammes) / 100;
    total.g += (a.g * grammes) / 100;
    total.l += (a.l * grammes) / 100;
  });
  const pour100 = (x: number) => Math.round((x / total.poids) * 1000) / 10;
  return {
    id: plat.id, nom: plat.nom, estimation: true, source: "restaurant",
    kcal: Math.round((total.kcal / total.poids) * 100), p: pour100(total.p), g: pour100(total.g), l: pour100(total.l),
  };
});

/** Les 32 aliments de la toute première version, encore présents dans d'anciens repas */
const ANCIENS_VERS_CIQUAL: Record<string, number> = {
  a01: 36018, a02: 6250, a03: 26036, a04: 26039, a05: 22000, a06: 28900, a07: 9104, a08: 9100,
  a09: 9811, a10: 9810, a11: 4003, a12: 7110, a13: 7001, a14: 32140, a15: 20587, a16: 20030,
  a17: 20351, a18: 20021, a19: 20276, a20: 25604, a21: 13039, a22: 13005, a23: 19593, a24: 19644,
  a25: 19724, a26: 19041, a27: 12115, a28: 17270, a29: 16400, a30: 15000, a31: 31074, a32: 13004,
};

const INDEX = new Map<string, Aliment>();
CIQUAL.forEach((a) => INDEX.set(a[0], alimentCiqual(a[0])));
ALIMENTS_LISTE.concat(ALIMENTS_RESTAURANT).forEach((a) => INDEX.set(a.id, a));
Object.entries(ANCIENS_VERS_CIQUAL).forEach(([id, code]) => {
  const a = INDEX.get(`c${code}`);
  if (a) INDEX.set(id, a);
});

/** Un aliment par son identifiant : la table commune, puis ceux de l'utilisateur */
export function trouverAliment(id: string, perso: Aliment[] = []): Aliment | undefined {
  return INDEX.get(id) || perso.find((a) => a.id === id);
}

/** Ceux que l'on peut chercher : ceux de l'utilisateur (sans les supprimés), puis la liste courte */
export function tousLesAliments(perso: Aliment[] = []): Aliment[] {
  return perso.filter((a) => !a.supprime).concat(ALIMENTS_LISTE);
}

export type Portion = Unite & { gDefaut: number; densite: number | null };

/** Les unités d'un aliment. poidsUnites : les poids corrigés par l'utilisateur (« c22000|oeuf » → 60) */
export function portionsPour(aliment: Aliment, poidsUnites: Record<string, number> = {}): Portion[] {
  return (aliment.unites || []).map((u) => ({
    ...u, gDefaut: u.g, g: poidsUnites[`${aliment.id}|${u.cle}`] || u.g, densite: aliment.boisson || null,
  }));
}

// ----- Grammes ou millilitres : tout est enregistré en grammes, une boisson s'affiche en ml -----

export function enMesure(g: number, densite?: number | null): number {
  return Math.round((g / (densite || 1)) * 10) / 10;
}
export function enGrammes(valeur: number, densite?: number | null): number {
  return Math.round(valeur * (densite || 1) * 10) / 10;
}
/** « 50 g », « 20 cl », « 15 ml » */
export function texteMesure(g: number, densite?: number | null): string {
  const v = enMesure(g, densite);
  if (!densite) return `${fmt(v, v % 1 ? 1 : 0)} g`;
  return v >= 40 ? `${fmt(v / 10, v % 10 ? 1 : 0)} cl` : `${fmt(v, v % 1 ? 1 : 0)} ml`;
}
/** « 1 œuf ≈ 50 g » */
export function textePoidsUnite(u: Portion): string {
  return `${u.affichage || `1 ${u.un}`} ≈ ${texteMesure(u.g, u.densite)}`;
}
/** « 180 g » ou « 250 ml » */
export function texteQuantite(aliment: Aliment | undefined, g: number): string {
  const v = Math.round(enMesure(g, aliment?.boisson));
  return `${fmt(v)} ${aliment?.boisson ? "ml" : "g"}`;
}
/** « 2 œufs », « 1,5 tranche » */
export function texteUnite(nombre: number, unite: Pick<Unite, "un" | "plusieurs">): string {
  return `${fmt(nombre, nombre % 1 ? 1 : 0)} ${nombre > 1 ? unite.plusieurs : unite.un}`;
}
