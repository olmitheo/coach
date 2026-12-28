import { z } from "zod";
import { formeAlimentPerso, formeLignesPlat } from "./aliments";
import { grammes, id, jour, kilos, liste, texte } from "./commun";
import { formeProfil } from "./profil";
import { formeFlamme } from "./suivi";

// Ce que le téléphone envoie à /api/enregistrer. La base refait les contrôles qui la concernent :
// voir enregistrer_modifications dans supabase/migrations/.

/** Au plus par envoi. La base refuse aussi plus de 100 modifications, ou 300 000 octets une fois relue. */
export const MODIFICATIONS_MAX = 100;
export const OCTETS_MAX = 200_000;

const ordre = z.int().min(0).max(100_000);

/** profils.donnees, partie par partie : seule la partie envoyée change */
const PARTIES = {
  profil: formeProfil,
  flamme: formeFlamme,
  theme: texte(20),
  creatine: z.object({ suivie: z.boolean() }),
  recents: liste(z.looseObject({ alimentId: id }), 100),
  poidsUnites: z.record(texte(160), grammes),
  derniereProposition: jour.nullable(),
  bilanVu: jour.nullable(),
  tournois: liste(jour, 400),
};

const commun = { id: z.uuid(), quand: z.iso.datetime({ offset: true }) };
const poser = z.enum(["poser", "corriger"]);
const partie = <C extends keyof typeof PARTIES>(cle: C) =>
  z.object({ ...commun, table: z.literal("profils"), action: z.literal("poser"), cle: z.literal(cle), valeur: PARTIES[cle] });
const ligne = <T extends string, C extends z.ZodType, V extends z.ZodType>(table: T, cle: C, valeur: V) =>
  z.object({ ...commun, table: z.literal(table), action: poser, cle, valeur });

export const formeModification = z.union([
  partie("profil"), partie("flamme"), partie("theme"), partie("creatine"), partie("recents"),
  partie("poidsUnites"), partie("derniereProposition"), partie("bilanVu"), partie("tournois"),
  ligne("lignes_repas", id, z.object({
    jour, repas: z.enum(["petitdej", "dejeuner", "collation", "diner"]), ordre, aliment_id: id,
    mange: grammes.nullable(), prevu: grammes.nullable(), portion: texte(200).nullable(),
  })),
  ligne("pesees", jour, z.object({ kg: kilos })),
  ligne("plats", id, z.object({ ordre, nom: texte(200).min(1), lignes: formeLignesPlat })),
  ligne("favoris", id, z.object({ ordre })),
  ligne("aliments_perso", id, formeAlimentPerso),
  ligne("creatine_jours", jour, z.object({ prise: z.boolean() })),
  z.object({ ...commun, table: z.enum(["lignes_repas", "plats", "favoris", "aliments_perso"]), action: z.literal("supprimer"), cle: id }),
  z.object({ ...commun, table: z.enum(["pesees", "creatine_jours"]), action: z.literal("supprimer"), cle: jour }),
]);
export type Modification = z.infer<typeof formeModification>;

/** « compte » : à qui sont ces modifications. Un autre compte ne peut pas les envoyer. */
export const formeEnvoi = z.object({ compte: z.uuid(), modifications: liste(formeModification, MODIFICATIONS_MAX).min(1) });

export const formeReponse = z.object({
  resultats: z.array(z.object({ id: z.string(), etat: z.enum(["faite", "ignoree", "refusee"]) })),
  /** L'heure du serveur, une fois tout enregistré */
  le: z.iso.datetime(),
});
export type Resultat = z.infer<typeof formeReponse>["resultats"][number];
