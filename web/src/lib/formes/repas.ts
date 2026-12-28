import { z } from "zod";
import type { LigneCompte } from "@/lib/calculs/journal";
import { grammes, id, jour, texte } from "./commun";

/** Les lignes de lignes_repas, telles que la base les donne */
export const formeLignesRepas = z.array(z.object({
  id, jour, repas: z.enum(["petitdej", "dejeuner", "collation", "diner"]), ordre: z.int(), aliment_id: id,
  mange: grammes.nullable(), prevu: grammes.nullable(), portion: texte(200).nullable(),
})) satisfies z.ZodType<LigneCompte[]>;
