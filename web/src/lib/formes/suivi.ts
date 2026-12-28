import { z } from "zod";
import type { Flamme } from "@/lib/types";
import { jour, liste, texte } from "./commun";

const compteur = z.int().min(0).max(100_000);

/** profils.donnees.flamme */
export const formeFlamme = z.looseObject({
  serie: compteur,
  record: compteur,
  jokers: z.int().min(0).max(2),
  dernier: jour.nullable(),
  message: z.discriminatedUnion("type", [
    z.looseObject({ type: z.literal("joker"), jokers: compteur, date: jour }),
    z.looseObject({ type: z.literal("repart"), ancienne: compteur, date: jour }),
    z.looseObject({ type: z.literal("gagne"), date: jour }),
  ]).nullable(),
}) satisfies z.ZodType<Flamme>;

/** coach_messages.actions : les propositions du coach, que l'on accepte ou refuse */
export const formeActionsCoach = liste(z.looseObject({
  type: z.enum(["aliments", "decaler", "alleger", "changer", "exercice", "pause", "kcal", "poids"]),
  statut: texte(20),
  resume: z.looseObject({ titre: texte(300), lignes: liste(texte(500), 60), alerte: texte(1000).optional() }).optional(),
}), 20);
