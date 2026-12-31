import type { Profil, RappelId } from "@/lib/types";

// Les rappels, avec les mêmes noms et les mêmes heures que l'ancienne appli.

export type DefinitionRappel = { id: RappelId; nom: string; detail: string; heure?: string };
export const RAPPELS: DefinitionRappel[] = [
  { id: "dejeuner", nom: "Déjeuner", detail: "Si aucun déjeuner n’est noté", heure: "14:00" },
  { id: "diner", nom: "Dîner", detail: "Si aucun dîner n’est noté", heure: "21:30" },
  { id: "seance", nom: "Séance", detail: "Si la séance du jour n’est pas notée. Rien les jours de repos, ni en pause.", heure: "18:00" },
  { id: "pesee", nom: "Pesée", detail: "Les jours que tu choisis, si tu ne t’es pas encore pesé", heure: "08:00" },
  { id: "bilan", nom: "Bilan de la semaine", detail: "Le dimanche", heure: "20:00" },
  { id: "felicitations", nom: "Félicitations", detail: "Palier ou objectif atteint, record battu" },
];
const JOURS_PESEE = ["lun", "jeu", "sam"];
export const HEURE_MIN = "08:00";
export const HEURE_MAX = "21:59";

/** Jamais avant 8 h, ni à partir de 22 h. Illisible : l'heure habituelle. */
export function borner(heure: string | null | undefined, habituelle: string): string {
  if (!heure || !/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) return habituelle;
  return heure < HEURE_MIN ? HEURE_MIN : heure > HEURE_MAX ? HEURE_MAX : heure;
}

export type ReglagesRappels = { active: boolean; rappels: Record<RappelId, { on: boolean; heure: string }>; joursPesee: string[] };

/** Les réglages du compte, complétés : un rappel jamais réglé est allumé */
export function reglagesRappels(p: Pick<Profil, "notifications">): ReglagesRappels {
  const n = p.notifications ?? {};
  const rappels = Object.fromEntries(RAPPELS.map(({ id, heure = "" }) =>
    [id, { on: n.rappels?.[id]?.on !== false, heure: heure && borner(n.rappels?.[id]?.heure, heure) }])) as ReglagesRappels["rappels"];
  return { active: !!n.active, rappels, joursPesee: n.joursPesee ?? JOURS_PESEE };
}

/** Les réponses du formulaire. Les heures d'un rappel éteint sont gardées. */
export function lireReglages(champs: FormData, avant: ReglagesRappels): ReglagesRappels {
  const rappels = Object.fromEntries(RAPPELS.map(({ id, heure = "" }) =>
    [id, { on: champs.has(id), heure: heure && borner(String(champs.get(`heure-${id}`) ?? ""), avant.rappels[id].heure) }])) as ReglagesRappels["rappels"];
  return { ...avant, rappels, joursPesee: champs.getAll("jour-pesee").map(String) };
}
