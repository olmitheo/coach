import type { GoutSport, NiveauSport, Profil, TypePref } from "@/lib/types";
import { lieuxDisponibles } from "./exercices";

export const NIVEAUX_SPORT: Record<NiveauSport, { nom: string; detail: string }> = {
  debutant: { nom: "Débutant", detail: "Exercices simples et guidés, explications détaillées" },
  pratique: { nom: "J’ai déjà pratiqué", detail: "Exercices classiques" },
  habitue: { nom: "Habitué", detail: "Exercices plus techniques, plus de volume" },
};
export const TYPES_PREF: Record<TypePref, string> = {
  course: "Course", fractionne: "Fractionné", velo: "Vélo", rameur: "Rameur", salle: "Muscu en salle", poids: "Muscu au poids du corps", mobilite: "Mobilité et étirements",
};
export const NIVEAUX_PREF: Record<GoutSport, string> = { aime: "J’aime", ok: "Ça me va", pasTrop: "J’aime pas trop" };
export const NOTE_PREF: Record<GoutSport, number> = { aime: 2, ok: 1, pasTrop: 0 };

export type Preferences = Record<TypePref, GoutSport>;

export function preferencesSport(p: Profil): Preferences {
  const pref = p.preferencesSport || {};
  return Object.fromEntries((Object.keys(TYPES_PREF) as TypePref[]).map((c) => {
    const gout = pref[c];
    return [c, gout && gout in NOTE_PREF ? gout : "ok"];
  })) as Preferences;
}

/** Muscu en salle, ou circuit au poids du corps si la salle plaît moins (ou s'il n'y en a pas) */
export function modeMuscu(p: Profil, pref = preferencesSport(p)): "salle" | "poids" {
  return lieuxDisponibles(p).includes("salle") && NOTE_PREF[pref.salle] >= NOTE_PREF[pref.poids] ? "salle" : "poids";
}

/** Le cardio facile : course, vélo ou rameur, le plus aimé (la course à égalité) */
export function sportFacile(p: Profil, pref = preferencesSport(p)): "course" | "velo" | "rameur" {
  const lieux = lieuxDisponibles(p);
  const possibles = (["course", "velo", "rameur"] as const).filter((c) => c !== "rameur" || lieux.includes("salle"));
  return possibles.reduce<"course" | "velo" | "rameur">((a, c) => (NOTE_PREF[pref[c]] > NOTE_PREF[pref[a]] ? c : a), "course");
}

/** Le cardio intense : fractionné en course, sinon à vélo ou au rameur s'ils plaisent davantage */
export function sportDur(p: Profil, pref = preferencesSport(p)): "fractionne" | "velo" | "rameur" {
  if (pref.fractionne !== "pasTrop") return "fractionne";
  const lieux = lieuxDisponibles(p);
  const autres = (["velo", "rameur"] as const).filter((c) => (c !== "rameur" || lieux.includes("salle")) && pref[c] !== "pasTrop");
  return autres.sort((a, b) => NOTE_PREF[pref[b]] - NOTE_PREF[pref[a]])[0] || "fractionne";
}
