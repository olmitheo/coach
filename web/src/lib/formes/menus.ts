import { z } from "zod";
import type { JourMenu, Menus } from "@/lib/types";
import { grammes, id, jour, liste, texte } from "./commun";

const repasPrevu = z.looseObject({
  r: id,
  k: z.number().min(0).max(10_000).optional(),
  lignes: liste(z.looseObject({ a: id, g: grammes }), 40).optional(),
  sans: liste(id, 40).optional(),
  fixe: z.boolean().optional(),
  seul: z.boolean().optional(),
});
/** Les repas prévus d'un jour */
export const formeJourMenu = z.looseObject({
  cible: z.number().min(0).max(10_000),
  repas: z.looseObject({ petitdej: repasPrevu.optional(), dejeuner: repasPrevu.optional(), collation: repasPrevu.optional(), diner: repasPrevu.optional() }),
}) satisfies z.ZodType<JourMenu>;
export const formeStyleMenus = z.enum(["routine", "mixte", "variete", "sans"]);
export const facteur = z.number().min(0.1).max(5);

/** Les menus enregistrés. Ce qui manque est ajouté ensuite par completerMenus. */
export const formeMenus = z.looseObject({
  mode: formeStyleMenus.optional(),
  semaines: z.record(jour, z.record(jour, formeJourMenu)).optional(),
  avis: z.record(texte(80), z.union([z.literal(1), z.literal(-1)])).optional(),
  mange: z.record(texte(80), jour).optional(),
  ajust: z.record(texte(80), z.looseObject({ f: facteur, date: jour })).optional(),
  placard: liste(id, 2000).optional(),
  courses: z.record(jour, z.record(texte(80), grammes)).optional(),
  coursesVues: jour.optional(),
}) satisfies z.ZodType<Partial<Menus>>;
