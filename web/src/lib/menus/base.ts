import { trouverAliment } from "@/lib/aliments/catalogue";
import type { Plan } from "@/lib/calculs/calories";
import { planDuJour } from "@/lib/calculs/calories";
import { lundiDe } from "@/lib/calculs/dates";
import type { Aliment, DonneesMenus, LigneMenu, Menus, ModeMenus, RepasId, RepasPrevu } from "@/lib/types";
import { type Exclusions, exclusionsMenus } from "./exclusions";
import { RECETTE_PAR_ID } from "./recettes";

export const MODES_MENUS: Record<ModeMenus, { nom: string; texte: string }> = {
  routine: { nom: "Routine", texte: "Peu de plats différents, qui reviennent souvent." },
  mixte: { nom: "Mixte", texte: "Petit-déjeuner et midi assez fixes, dîner qui change." },
  variete: { nom: "Variété", texte: "Un maximum de plats différents." },
  sans: { nom: "Pas de menus", texte: "L’appli ne propose pas de repas." },
};
/** Part des kcal du jour */
export const PART_REPAS: Record<RepasId, number> = { petitdej: 0.25, dejeuner: 0.33, collation: 0.1, diner: 0.32 };
/** L'heure à partir de laquelle un repas d'aujourd'hui est passé */
export const FIN_REPAS: Record<RepasId, number> = { petitdej: 11, dejeuner: 15, collation: 18, diner: 23 };
export const OEUF = "c22000";
export const PETITS_INGREDIENTS = ["c17270", "c17130", "c16400", "c31008", "c11104", "c13009"]; // huiles, beurre, miel, sauce soja, citron

/** Les menus enregistrés, avec une valeur par défaut pour ce qui manque */
export function completerMenus(m?: Partial<Menus> | null): Menus {
  return { ...m, mode: m?.mode ?? "mixte", semaines: m?.semaines ?? {}, avis: m?.avis ?? {}, mange: m?.mange ?? {}, ajust: m?.ajust ?? {}, placard: m?.placard ?? [], courses: m?.courses ?? {} };
}

/** Le moment et le hasard : toujours donnés par l'appelant */
export type Quand = { jour: string; heure: number; hasard: () => number };

/** Ce que partagent les calculs d'un même appel. d.menus est une copie : elle peut être modifiée ici. */
export type Contexte = { d: DonneesMenus; quand: Quand; plan: Plan; exclusions: Exclusions };
export function contexte(d: DonneesMenus, quand: Quand): Contexte {
  return { d: { ...d, menus: structuredClone(d.menus) }, quand, plan: planDuJour(d, quand.jour), exclusions: exclusionsMenus(d.profil, d.aliments) };
}

/** Un ingrédient de recette ou de menu : toujours dans la table commune */
export function ingredient(id: string): Aliment {
  const a = trouverAliment(id);
  if (!a) throw new Error(`Ingrédient introuvable : ${id}`);
  return a;
}
export function kcalLignes(lignes: LigneMenu[]): number {
  return lignes.reduce((t, l) => t + (ingredient(l.a).kcal * l.g) / 100, 0);
}

export type RepasPret = RepasPrevu & { lignes: LigneMenu[] };
export function repasPrevu(menus: Menus, cle: string, repasId: RepasId): RepasPret | null {
  const m = menus.semaines[lundiDe(cle)]?.[cle]?.repas[repasId];
  if (menus.mode === "sans" && !m?.seul) return null;
  return m && RECETTE_PAR_ID.has(m.r) ? { ...m, lignes: m.lignes ?? [] } : null;
}
export function idLignePrevue(cle: string, repasId: RepasId, a: string): string {
  return `m-${cle}-${repasId}-${a}`;
}
/** Une ligne de ce menu est déjà dans le journal */
export function repasEntame(d: Pick<DonneesMenus, "journal">, cle: string, repasId: RepasId): boolean {
  return (d.journal[cle]?.[repasId] || []).some((l) => l.id?.startsWith(`m-${cle}-${repasId}-`));
}
