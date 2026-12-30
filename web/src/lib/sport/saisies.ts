import { lireNombre } from "@/lib/calculs/nombres";
import type { DonneesSport, LigneExercice, Ressenti, Seance, SeancePrevue, ZoneMuscu } from "@/lib/types";
import { allureDe, lireAllure } from "./bases";
import { chargeAffichee } from "./charges";
import { EXERCICES, exercicePourAffichage, type VersionExercice } from "./exercices";
import { EXERCICES_REFERENCE } from "./references";
import type { Adaptation } from "./adaptation";

// Lire les formulaires d'une séance notée. Chaque lecture donne ce qui est à noter, ou la première erreur.

export type Textes = Record<string, string | undefined>;
type Donnees = Omit<Seance, "id" | "noteeLe">;
export type Lecture<T = Donnees> = { donnees: T; erreur?: undefined } | { erreur: string; donnees?: undefined };

const DUREE = "Indique la durée en minutes.";
const lu = (t: Textes, nom: string) => (t[nom] ?? "").trim();
const dureeJuste = (n: number | null): n is number => !!n && n >= 1 && n <= 600;
const arrondi = (km: number) => Math.round(km * 100) / 100;

/** Le ressenti et la douleur, à la fin de chaque formulaire */
export function lireFin(t: Textes): Lecture<Pick<Seance, "ressenti" | "douleur">> {
  if (t.mal && !t.zoneMal) return { erreur: "Indique où tu as eu mal." };
  return { donnees: { ...(t.ressenti ? { ressenti: t.ressenti as Ressenti } : {}), ...(t.mal && t.zoneMal ? { douleur: { zone: t.zoneMal } } : {}) } };
}

export function lireFaite(t: Textes, date: string, prevu: SeancePrevue): Lecture {
  const fin = lireFin(t);
  if (fin.erreur !== undefined) return fin;
  return { donnees: { date, statut: "fait", type: prevu.type, focus: prevu.focus, sorte: prevu.sorte, duree: prevu.duree, planId: prevu.id, ...fin.donnees } };
}

/** Une séance de course, de vélo ou de rameur : le type noté */
export function typeCardio(prevu: SeancePrevue): "velo" | "rameur" | "fractionne" | "footing" {
  if (/^velo/.test(prevu.sorte ?? "")) return "velo";
  if (/^rameur/.test(prevu.sorte ?? "")) return "rameur";
  return prevu.sorte === "fractionne" ? "fractionne" : "footing";
}
export const estCourse = (s: SeancePrevue) => s.type === "cardio" && s.sorte !== "agilite";

export function lireCourse(t: Textes, date: string, prevu: SeancePrevue): Lecture {
  const [duree, distance] = [lireNombre(t.duree), lireNombre(t.distance)];
  let allure: number | null = null;
  if (lu(t, "allure")) {
    const kmh = t.mesure === "vitesse" ? lireNombre(t.allure) : null;
    allure = t.mesure === "vitesse" ? (kmh && kmh > 0 && kmh < 80 ? 3600 / kmh : null) : lireAllure(t.allure);
    if (!allure) return { erreur: t.mesure === "vitesse" ? "Écris la vitesse en km/h, par exemple 12." : "Écris l’allure en minutes et secondes, par exemple 5:30." };
  }
  if (!dureeJuste(duree)) return { erreur: DUREE };
  if (lu(t, "distance") && !(distance && distance > 0 && distance <= 300)) return { erreur: "La distance doit être en km, par exemple 6,5." };
  const fin = lireFin(t);
  if (fin.erreur !== undefined) return fin;
  const calculee = allure ?? allureDe(duree, distance);
  return { donnees: {
    date, statut: "fait", type: typeCardio(prevu), sorte: prevu.sorte, duree: Math.round(duree), planId: prevu.id,
    ...(distance ? { distance: arrondi(distance) } : {}),
    ...(calculee ? { allure: Math.round(calculee) } : {}),
    ...(t.tenues ? { repsTenues: t.tenues === "oui" } : {}),
    ...fin.donnees,
  } };
}

export const AVEC_DISTANCE = ["footing", "fractionne", "velo", "autre"];

/** « J'ai fait autre chose », ou une séance en plus. Un champ caché par le type choisi n'est pas lu. */
export function lireAutre(t: Textes, date: string, statut: "autre" | "ajoutee", prevu: SeancePrevue | undefined): Lecture {
  const type = t.type ?? "footing";
  const course = AVEC_DISTANCE.includes(type);
  const duree = lireNombre(t.duree);
  const distance = course ? lireNombre(t.distance) : null;
  const allure = course && lu(t, "allure") ? lireAllure(t.allure) : null;
  if (!dureeJuste(duree)) return { erreur: DUREE };
  if (course && lu(t, "distance") && !(distance && distance > 0 && distance <= 300)) return { erreur: "La distance doit être en km, par exemple 8,2." };
  if (course && lu(t, "allure") && !allure) return { erreur: "Écris l’allure en minutes et secondes, par exemple 5:30." };
  const fin = lireFin(t);
  if (fin.erreur !== undefined) return fin;
  const calculee = allure ?? allureDe(duree, distance);
  return { donnees: {
    date, statut, type, duree: Math.round(duree),
    ...(type === "muscu" ? { zone: (t.zone ?? "complet") as ZoneMuscu } : {}),
    ...(distance ? { distance: arrondi(distance) } : {}),
    ...(calculee ? { allure: calculee } : {}),
    ...fin.donnees,
    ...(statut === "autre" && prevu ? { planId: prevu.id } : {}),
  } };
}

/** Un exercice dont on peut noter la charge. kg, reps : déjà remplis. */
export type ExerciceACharger = { id: string; nom: string; kg: string; reps: string };
const enTexte = (n: number | null | undefined) => (n ? String(n).replace(".", ",") : "");

/** Aucun pour un circuit au poids du corps */
export function exercicesACharger(d: DonneesSport, s: Seance, prevu: SeancePrevue | undefined, adapt: Adaptation): ExerciceACharger[] {
  if (prevu?.mode === "poids") return [];
  const source: LigneExercice[] = prevu?.type === "muscu" ? prevu.exercices ?? [] : EXERCICES_REFERENCE.map((id) => ({ id, reps: "8" }));
  return source.flatMap((e) => {
    const v = exercicePourAffichage(d.profil, e.id);
    if (!v || v.lieu !== "salle" || v.id !== e.id || !["haut", "bas"].includes(EXERCICES[e.id]?.cat ?? "")) return [];
    const deja = s.charges?.[e.id];
    return [{ id: e.id, nom: v.nom, kg: enTexte(deja?.kg ?? chargeAffichee(d, e, v, prevu ?? null, adapt)?.kg), reps: enTexte(deja?.reps ?? parseInt(e.reps ?? "", 10)) }];
  });
}
export function lireCharges(t: Textes, exercices: ExerciceACharger[]): Lecture<NonNullable<Seance["charges"]>> {
  const charges: NonNullable<Seance["charges"]> = {};
  for (const { id } of exercices) {
    if (!lu(t, `kg-${id}`)) continue;
    const [kg, reps] = [lireNombre(t[`kg-${id}`]), lireNombre(t[`reps-${id}`])];
    if (!kg || kg <= 0 || kg > 400 || !reps || reps < 1 || reps > 30) return { erreur: "Pour chaque exercice rempli, indique la charge (kg) et les répétitions (1 à 30)." };
    charges[id] = { kg, reps: Math.round(reps) };
  }
  return { donnees: charges };
}

export type ChampTest = { id: string; nom: string; aide: string; unite: string; champ: string };
export function champsTest(d: DonneesSport, prevu: SeancePrevue): ChampTest[] {
  return (prevu.exercices ?? []).flatMap((e) => {
    const v: VersionExercice | null = exercicePourAffichage(d.profil, e.id);
    if (!v) return [];
    const gainage = EXERCICES[e.id]?.cat === "gainage";
    const charge = v.lieu === "salle" && !gainage;
    return [{
      id: e.id, nom: v.nom, champ: `${charge ? "kg" : "reps"}-${e.id}`, unite: charge ? "kg" : gainage ? "s" : "rép.",
      aide: charge ? (prevu.variante === "apprentissage" ? "La charge utilisée" : "La charge pour 8 répétitions, 2 en réserve") : gainage ? "La durée tenue" : "En 1 minute",
    }];
  });
}
export function lireTest(t: Textes, date: string, prevu: SeancePrevue, champs: ChampTest[]): Lecture {
  const charges: Record<string, number> = {};
  const reps: Record<string, number> = {};
  const km = prevu.footing && lu(t, "distance") ? lireNombre(t.distance) : null;
  if (prevu.footing && lu(t, "distance") && (!km || km < 0.5 || km > 10)) return { erreur: "La distance en 20 minutes doit être entre 0,5 et 10 km." };
  for (const c of champs) {
    if (!lu(t, c.champ)) continue;
    const n = lireNombre(t[c.champ]);
    if (!n || n <= 0 || n > 400) return { erreur: "Vérifie les nombres saisis." };
    if (c.champ.startsWith("kg-")) charges[c.id] = n;
    else reps[c.id] = Math.round(n);
  }
  const fin = lireFin(t);
  if (fin.erreur !== undefined) return fin;
  const apprentissage = prevu.variante === "apprentissage" && Object.keys(charges).length > 0;
  return { donnees: {
    date, statut: "fait", type: "test", variante: prevu.variante, duree: prevu.duree, planId: prevu.id,
    resultats: { charges: apprentissage ? {} : charges, reps, ...(km ? { distance: arrondi(km) } : {}), ...(apprentissage ? { chargesApprentissage: charges } : {}) },
    ...fin.donnees,
  } };
}
