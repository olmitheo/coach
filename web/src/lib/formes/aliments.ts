import { z } from "zod";
import type { Aliment, Recent } from "@/lib/types";
import { grammes, id, liste, texte } from "./commun";

const pour100 = z.number().min(0).max(1000);

/** aliments_perso.donnees : un aliment créé, scanné ou un complément */
export const formeAlimentPerso = z.looseObject({
  id,
  nom: texte(300).min(1),
  kcal: pour100,
  p: pour100,
  g: pour100,
  l: pour100,
  unites: liste(z.looseObject({
    cle: texte(40), un: texte(100), plusieurs: texte(100), g: grammes, affichage: texte(100).optional(),
  }), 30).optional(),
  boisson: z.number().positive().max(5).optional(),
  type: texte(40).optional(),
  marque: texte(200).optional(),
  code: texte(40).optional(),
  origine: texte(40).optional(),
  supprime: z.boolean().optional(),
}) satisfies z.ZodType<Aliment>;

/** profils.donnees.recents */
export const formeRecents = liste(z.looseObject({
  alimentId: id,
  unite: z.union([texte(40), z.number()]).optional(),
  nombre: z.number().nullish(),
}), 100) satisfies z.ZodType<Recent[]>;

/** plats.lignes : les aliments d'un plat enregistré */
export const formeLignesPlat = liste(z.looseObject({
  alimentId: id,
  mange: grammes.nullish(),
  portion: z.unknown().optional(),
}), 100);
