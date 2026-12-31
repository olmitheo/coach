import { z } from "zod";
import type { Profil } from "@/lib/types";
import { jour, kcalParJour, kilos, liste, periode, texte } from "./commun";
import { formePreferencesSport, formeReglagesSport, formeSeancePrevue } from "./sport";

const kcalDatees = z.looseObject({ kcal: kcalParJour, date: jour });

const pause = z.looseObject({ debut: jour, fin: jour.nullable(), motif: texte(40).optional() });

const parcours = z.looseObject({
  cle: texte(60),
  debut: jour,
  poidsDepart: kilos,
  paliers: liste(kilos, 60),
  phase: z.looseObject({
    numero: z.int().min(1).max(500), debut: jour, semaines: z.int().min(1).max(20),
    poidsDebut: kilos, prolongation: z.int().min(0).max(2000).optional(),
  }),
  palierAtteint: z.int().min(0).max(60),
  maintien: periode.extend({ semaines: z.int().min(1).max(10).optional() }).nullable(),
  proposition: z.looseObject({ date: jour }).nullable(),
  felicitation: z.looseObject({ palier: z.int(), date: jour, poids: kilos }).nullable(),
  atteint: z.looseObject({ date: jour, poids: kilos, choix: texte(30).optional() }).nullable(),
  nouvellePhaseVue: z.boolean().optional(),
});

const rappel = z.looseObject({ on: z.boolean().optional(), heure: texte(5).optional() }).optional();
const notifications = z.looseObject({
  active: z.boolean().optional(),
  rappels: z.looseObject({ dejeuner: rappel, diner: rappel, seance: rappel, pesee: rappel, bilan: rappel, felicitations: rappel }).optional(),
  joursPesee: liste(texte(3), 7).optional(),
});

/** Un profil à jour. Un profil d'une ancienne version passe d'abord par migrerProfil. */
export const formeProfil = z.looseObject({
  sexe: z.enum(["homme", "femme"]),
  age: z.number().min(1).max(130),
  taille: z.number().min(50).max(260),
  poids: kilos,
  objectif: z.enum(["perte", "masse", "maintien", "recompo", "endurance", "performance", "evenement", "forme", "bienetre"]),
  rythme: z.enum(["tranquille", "normal", "rapide"]),
  poidsVise: kilos.nullish(),
  travail: z.enum(["assis", "debout", "physique"]),
  sport: z.enum(["0", "1-2", "3-4", "5+"]),
  sportNom: texte(60).optional(),
  sportAutre: texte(100).optional(),
  intensite: z.enum(["legere", "moderee", "intense"]).nullish(),
  jours: liste(texte(3), 7).optional(),
  epreuve: z.looseObject({
    sport: texte(60), sportAutre: texte(100).optional(), but: texte(500).optional(),
    distance: z.number().min(0).max(1000).nullish(), date: z.union([jour, z.literal("")]).optional(), temps: texte(60).optional(),
  }).optional(),
  depenseBracelet: kcalParJour.optional(),
  depenseWhoop: z.looseObject({
    kcal: kcalParJour, jours: z.int().min(0).max(400).optional(), depuis: jour, maj: jour.optional(), derniere: jour.optional(),
  }).optional(),
  depenseAjustee: kcalDatees.optional(),
  cibleChoisie: kcalDatees.nullish(),
  debut: z.looseObject({ date: jour, kg: kilos }).optional(),
  parcours: parcours.nullish(),
  pause: pause.nullish(),
  reprise: periode.optional(),
  pausesPassees: liste(pause, 50).optional(),
  objectifAtteint: z.looseObject({ date: jour, poids: kilos, ancien: kilos.nullish() }).optional(),
  sportReglages: formeReglagesSport.optional(),
  preferencesSport: formePreferencesSport.optional(),
  modifsSport: z.record(jour, formeSeancePrevue).optional(),
  coachNotes: z.looseObject({ refus: texte(300).optional(), allergies: texte(300).optional() }).optional(),
  notifications: notifications.optional(),
  whoopIgnorees: liste(texte(80), 2000).optional(),
}) satisfies z.ZodType<Profil>;
