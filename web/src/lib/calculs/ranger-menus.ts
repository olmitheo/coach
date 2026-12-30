import type { JourMenu, Menus, ModeMenus } from "@/lib/types";
import { lundiDe } from "./dates";

// Ranger les menus lus dans le compte. Sans la table des aliments : ces fonctions servent à tous les écrans.

export type LignesMenus = {
  mode?: ModeMenus | null;
  coursesVues?: string | null;
  jours: { jour: string; donnees: JourMenu }[];
  recettes: { recette: string; avis: number | null; mange_le: string | null }[];
  aliments: { aliment_id: string; maison: boolean | null; facteur: number | null; facteur_jour: string | null }[];
  courses: { lundi: string; aliment_id: string; grammes: number }[];
};

/** Une clé en moins, sans toucher à l'objet reçu */
export const sansCle = <T>(objet: Record<string, T>, cle: string): Record<string, T> => Object.fromEntries(Object.entries(objet).filter(([c]) => c !== cle));

export function poserJourMenu(menus: Menus, jour: string, donnees: JourMenu): Menus {
  const lundi = lundiDe(jour);
  return { ...menus, semaines: { ...menus.semaines, [lundi]: { ...menus.semaines[lundi], [jour]: donnees } } };
}
export const jourMenu = (menus: Menus, jour: string): JourMenu | undefined => menus.semaines[lundiDe(jour)]?.[jour];

/** La clé d'un article de courses : « 2026-12-28|c9100 » */
export const cleCourse = (lundi: string, aliment: string) => `${lundi}|${aliment}`;
export function lireCleCourse(cle: string): [lundi: string, aliment: string] {
  const barre = cle.indexOf("|");
  return [cle.slice(0, barre), cle.slice(barre + 1)];
}
/** 0 gramme : l'article est décoché */
export function poserCourse(menus: Menus, cle: string, grammes: number): Menus {
  const [lundi, aliment] = lireCleCourse(cle);
  const semaine = menus.courses[lundi] ?? {};
  return { ...menus, courses: { ...menus.courses, [lundi]: grammes > 0 ? { ...semaine, [aliment]: grammes } : sansCle(semaine, aliment) } };
}

export function rangerMenus(l: LignesMenus): Menus {
  let menus: Menus = {
    mode: l.mode ?? "mixte",
    semaines: {},
    avis: Object.fromEntries(l.recettes.flatMap((r) => (r.avis ? [[r.recette, r.avis]] : []))),
    mange: Object.fromEntries(l.recettes.flatMap((r) => (r.mange_le ? [[r.recette, r.mange_le]] : []))),
    ajust: Object.fromEntries(l.aliments.flatMap((a) => (a.facteur && a.facteur_jour ? [[a.aliment_id, { f: a.facteur, date: a.facteur_jour }]] : []))),
    placard: l.aliments.flatMap((a) => (a.maison ? [a.aliment_id] : [])),
    courses: {},
    ...(l.coursesVues ? { coursesVues: l.coursesVues } : {}),
  };
  for (const { jour, donnees } of l.jours) menus = poserJourMenu(menus, jour, donnees);
  for (const c of l.courses) menus = poserCourse(menus, cleCourse(c.lundi, c.aliment_id), c.grammes);
  return menus;
}
