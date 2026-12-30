import { z } from "zod";
import type { Produit } from "@/lib/aliments/produit";
import { texte } from "./commun";

export const formeDemandeProduit = z.strictObject({ code: z.string().regex(/^\d{8,14}$/) });

const valeur = z.number().nullable();
/** Ce que /api/produit renvoie. null : Open Food Facts ne connaît pas ce code. */
export const formeReponseProduit = z.object({
  produit: z.object({
    nom: texte(80), marque: texte(60), type: z.enum(["aliment", "boisson", "complement"]),
    kcal: valeur, p: valeur, g: valeur, l: valeur, portion: valeur,
    portionTexte: texte(80).optional(), depuisKj: z.boolean().optional(),
    code: texte(14), origine: z.literal("off"),
  }).nullable(),
}) satisfies z.ZodType<{ produit: Produit | null }>;
