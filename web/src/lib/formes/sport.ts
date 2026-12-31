import { z } from "zod";
import type { DonneesWhoop, PlanSemaine, ReglagesSport, Seance, SeanceEnCours, SeancePrevue } from "@/lib/types";
import { id, instant, jour, liste, texte } from "./commun";

const nombre = (max: number) => z.number().min(0).max(max);
const zone = z.enum(["haut", "bas", "complet"]);
const parExercice = <T extends z.ZodType>(forme: T) => z.record(texte(60), forme);

export const formeReferenceMuscu = z.looseObject({
  kg: nombre(500).optional(), reps: nombre(200).optional(), rir: nombre(20).optional(), rm: nombre(1000).optional(),
  date: z.union([jour, z.literal("")]).optional(), source: texte(20).optional(),
});

/** date : le jour de l'allure facile, dans references_sport */
export const formeReferenceCourse = z.looseObject({
  facile: nombre(3000).optional(), temps5: nombre(20_000).optional(), date5: jour.optional(), temps10: nombre(40_000).optional(), date10: jour.optional(), date: jour.optional(),
});

/** profil.sportReglages */
export const formeReglagesSport = z.looseObject({
  seances: z.int().min(1).max(7),
  lieux: liste(z.enum(["salle", "maison", "dehors"]), 3).optional(),
  niveauMuscu: z.enum(["debutant", "pratique", "habitue"]),
  niveauCourse: z.enum(["debutant", "pratique", "habitue"]),
  exclus: liste(texte(60), 100).optional(),
  debut: jour.optional(),
  connait: z.boolean().optional(),
  references: z.looseObject({
    course: formeReferenceCourse.optional(),
    muscu: parExercice(formeReferenceMuscu).optional(),
  }).optional(),
  referencesDate: jour.optional(),
  propositionVue: z.looseObject({ muscu: jour.optional(), course: jour.optional() }).optional(),
}) satisfies z.ZodType<ReglagesSport>;

const gout = z.enum(["aime", "ok", "pasTrop"]);
export const formePreferencesSport = z.looseObject({
  course: gout.optional(), fractionne: gout.optional(), velo: gout.optional(), rameur: gout.optional(),
  salle: gout.optional(), poids: gout.optional(), mobilite: gout.optional(),
});

const formeSerie = z.looseObject({ kg: nombre(1000).nullish(), reps: z.union([nombre(1000), texte(20)]).nullish(), fait: z.boolean().optional() });

/** seances_sport.donnees */
export const formeSeance = z.looseObject({
  id,
  date: jour,
  statut: z.enum(["fait", "autre", "ajoutee", "pas-faite"]),
  type: texte(30),
  ressenti: z.enum(["facile", "correct", "difficile"]).nullish(),
  planId: texte(80).optional(),
  source: texte(20).optional(),
  variante: texte(30).optional(),
  zone: zone.optional(),
  focus: zone.optional(),
  sorte: texte(40).optional(),
  duree: nombre(1440).nullish(),
  distance: nombre(500).nullish(),
  allure: nombre(100_000).nullish(),
  douleur: z.looseObject({ zone: texte(30), levee: jour.optional() }).optional(),
  repsTenues: z.boolean().nullish(),
  series: parExercice(liste(formeSerie, 50)).optional(),
  charges: parExercice(z.looseObject({ kg: nombre(1000), reps: nombre(1000) })).optional(),
  records: liste(texte(300), 100).optional(),
  resultats: z.looseObject({
    distance: nombre(20).optional(), charges: parExercice(nombre(1000)).optional(),
    chargesApprentissage: parExercice(nombre(1000)).optional(), reps: parExercice(nombre(1000)).optional(),
  }).optional(),
  whoop: z.looseObject({
    id: texte(80).optional(), sport: texte(80).nullish(), kcal: nombre(20_000).nullish(), fcMoy: nombre(300).nullish(), fcMax: nombre(300).nullish(), effort: nombre(21).nullish(),
  }).optional(),
  enPlus: z.boolean().optional(),
  noteeLe: instant.optional(),
}) satisfies z.ZodType<Seance>;

/** seance_en_cours.donnees. La base refuse plus de 30 000 octets. */
export const formeSeanceEnCours = z.looseObject({
  planId: texte(80).optional(),
  date: jour,
  titre: texte(200),
  focus: zone.optional(),
  duree: nombre(1440).optional(),
  circuit: z.boolean(),
  exercices: liste(z.looseObject({
    id: texte(60), nom: texte(100), reps: texte(40).optional(), repos: nombre(3600).optional(), avecKg: z.boolean(), series: liste(formeSerie, 20),
  }), 20),
}) satisfies z.ZodType<SeanceEnCours["donnees"]>;

const seancePrevue = {
  id: texte(80).optional(),
  type: z.enum(["muscu", "cardio", "leger", "recup", "test", "padel", "repos"]),
  intensite: z.enum(["intense", "modere", "leger", "repos", "test"]),
  titre: texte(200),
  description: texte(1000).optional(),
  duree: nombre(1440).optional(),
  exercices: liste(z.looseObject({ id: texte(60), series: nombre(50).optional(), reps: texte(40).optional(), repos: nombre(3600).optional(), duree: nombre(1440).optional() }), 60).optional(),
  focus: zone.optional(),
  zone: zone.optional(),
  variante: texte(30).optional(),
  mode: z.enum(["salle", "poids"]).optional(),
  court: z.boolean().optional(),
  sorte: texte(40).optional(),
  allureType: texte(30).optional(),
  allureTexte: texte(300).optional(),
  footing: z.boolean().optional(),
  pourquoi: texte(500).optional(),
  styleTexte: texte(300).optional(),
  progres: texte(1000).optional(),
  nouveaute: texte(1000).optional(),
  remplacements: parExercice(texte(60)).optional(),
  pause: z.boolean().optional(),
  lendemainTournoi: z.boolean().optional(),
  veilleTournoi: z.boolean().optional(),
  legere: z.boolean().optional(),
};
/** Une séance prévue ; « normale » : la séance d'origine d'une version allégée */
export const formeSeancePrevue = z.looseObject({ ...seancePrevue, normale: z.looseObject(seancePrevue).optional() }) satisfies z.ZodType<SeancePrevue>;

/** semaines_sport.donnees */
export const formeSemaineSport = z.looseObject({
  jours: z.record(jour, formeSeancePrevue),
  allegee: z.enum(["reprise", "maintien", "dur"]).nullish(),
  genere: jour.optional(),
  version: z.int().min(0).max(10_000).optional(),
  choixRecup: z.record(jour, z.enum(["legere", "normale"])).optional(),
  empreinte: texte(40).optional(),
}) satisfies z.ZodType<PlanSemaine>;

/** whoop_donnees.donnees */
export const formeDonneesWhoop = z.looseObject({
  etat: texte(40).optional(),
  score: nombre(100).nullish(),
  performance: nombre(100).nullish(),
  calibrage: z.boolean().optional(),
  sieste: z.boolean().optional(),
  minutes: nombre(3000).nullish(),
  debut: texte(40).optional(),
  fin: texte(40).nullish(),
  decalage: texte(10).nullish(),
  sport: texte(80).nullish(),
  effort: nombre(21).nullish(),
  kcal: nombre(30_000).nullish(),
  distance: nombre(1_000_000).nullish(),
  fcMoy: nombre(300).nullish(),
  fcMax: nombre(300).nullish(),
  fcRepos: nombre(300).nullish(),
  vfc: nombre(2000).nullish(),
}) satisfies z.ZodType<DonneesWhoop>;
