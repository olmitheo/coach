import type { LieuId, NiveauSport, Profil } from "@/lib/types";
import { type CategorieExercice, type Exercice, EXERCICES_LISTE } from "./exercices-liste";

export { EXERCICES_LISTE };
export type { Exercice };

export const LIEUX: Record<LieuId, { nom: string; detail: string }> = {
  salle: { nom: "Salle", detail: "Machines, barres, haltères" },
  maison: { nom: "Maison", detail: "Sans matériel : chaise, table, sac à dos" },
  dehors: { nom: "Dehors", detail: "Un parc, un banc, une barre" },
};
const ORDRE_LIEUX: LieuId[] = ["salle", "dehors", "maison"];

export const CATEGORIES_EXERCICES: Record<CategorieExercice, string> = {
  haut: "Muscu, haut du corps", bas: "Muscu, bas du corps", gainage: "Gainage", cardio: "Cardio", mobilite: "Mobilité et étirements",
};

export const EXERCICES: Record<string, Exercice | undefined> = Object.fromEntries(EXERCICES_LISTE.map((e) => [e.id, e]));

/** Le matériel disponible (salle et dehors par défaut) */
export function lieuxDisponibles(p: Profil): LieuId[] {
  const lieux = p.sportReglages?.lieux;
  return lieux?.length ? lieux : ["salle", "dehors"];
}
/** Pour un circuit au poids du corps : dehors ou maison si possible, sinon la version maison */
export function lieuxPoidsDuCorps(p: Profil): LieuId[] {
  const l = lieuxDisponibles(p).filter((x) => x !== "salle");
  return l.length ? l : ["maison"];
}
export function exercicesBloques(p: Profil): Set<string> {
  return new Set(p.sportReglages?.exclus || []);
}

export type VersionExercice = {
  base: Exercice; id: string; nom: string; lieu: LieuId; execution: string; muscles: string;
  detail?: string | null; consigne?: string | null;
  /** Le nom de l'exercice remplacé */
  remplace: string | null;
  raison?: "bloque";
};

/** La version d'un exercice pour le matériel disponible (sans regarder les blocages) */
export function versionPourLieux(id: string, lieux: LieuId[]): VersionExercice | null {
  const ex = EXERCICES[id];
  if (!ex) return null;
  const tel = ORDRE_LIEUX.find((l) => lieux.includes(l) && ex.lieux.includes(l));
  if (tel) return { base: ex, id: ex.id, nom: ex.nomPar?.[tel] || ex.nom, lieu: tel, execution: ex.execution, detail: ex.detail, consigne: ex.consigne, muscles: ex.muscles, remplace: null };
  for (const lieu of ORDRE_LIEUX.filter((l) => lieux.includes(l))) {
    const e = ex.equiv[lieu];
    if (!e) continue;
    if (typeof e === "string") {
      const autre = EXERCICES[e] as Exercice;
      return { base: ex, id: autre.id, nom: autre.nomPar?.[lieu] || autre.nom, lieu, execution: autre.execution, detail: autre.detail, consigne: autre.consigne, muscles: autre.muscles, remplace: ex.nom };
    }
    return { base: ex, id: `${ex.id}@${lieu}`, nom: e.nom, lieu, execution: e.execution, detail: null, consigne: null, muscles: ex.muscles, remplace: ex.nom };
  }
  return null;
}

/**
 * La vérification faite avant chaque affichage : un exercice bloqué n'est jamais montré.
 * On prend un exercice proche (même mouvement, puis même catégorie), non bloqué et pas déjà dans la séance.
 */
export function exercicePourAffichage(p: Profil, id: string, dejaPris = new Set<string>(), lieuxImposes: LieuId[] | null = null): VersionExercice | null {
  const lieux = lieuxImposes || lieuxDisponibles(p);
  const bloques = exercicesBloques(p);
  const libre = (v: VersionExercice | null): v is VersionExercice =>
    !!v && !bloques.has(v.base.id) && !bloques.has(v.id.split("@")[0]) && !dejaPris.has(v.id);
  const v = versionPourLieux(id, lieux);
  if (libre(v)) return v;
  const ex = EXERCICES[id];
  if (!ex) return null;
  const candidats = EXERCICES_LISTE.filter((e) => e.id !== id && e.cat === ex.cat)
    .sort((a, b) => Number(b.mvt === ex.mvt) - Number(a.mvt === ex.mvt));
  for (const c of candidats) {
    const autre = versionPourLieux(c.id, lieux);
    if (libre(autre)) return { ...autre, remplace: ex.nom, raison: "bloque" };
  }
  return null; // aucun exercice possible : il est retiré de la séance
}

/** Explication selon le niveau : courte (habitué), normale, ou détaillée (débutant) */
export function texteExecution(v: VersionExercice, niveau: NiveauSport): string {
  if (niveau === "habitue") return v.execution.split(". ")[0].replace(/\.?$/, ".");
  if (niveau === "debutant" && v.detail) return `${v.execution} ${v.detail}`;
  return v.execution;
}

export function nomExercice(id: string): string {
  return versionPourLieux(id, ["salle", "maison", "dehors"])?.nom ?? (EXERCICES[id]?.nom || id);
}
