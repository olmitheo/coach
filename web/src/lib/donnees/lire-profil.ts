import "server-only";

import { cache } from "react";
import { z } from "zod";
import { ajouterJours, cleDepuisDate } from "@/lib/calculs/dates";
import { migrerProfil, type AncienProfil } from "@/lib/calculs/migration";
import { jour, kilos, lire } from "@/lib/formes/commun";
import { formeAlimentPerso } from "@/lib/formes/aliments";
import { formeProfil } from "@/lib/formes/profil";
import { formeDonneesWhoop } from "@/lib/formes/sport";
import { formeFlamme } from "@/lib/formes/suivi";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";
import type { Aliment, Flamme, LigneWhoop, Pesee, Profil } from "@/lib/types";

/** Tout ce dont les écrans Installation et Profil ont besoin. Aucune date du jour ici : c'est le téléphone qui la connaît. */
export type DonneesProfil = {
  compte: string;
  /** L'heure du serveur juste avant la lecture : tout ce qui a été enregistré avant est dedans */
  lueLe: string;
  profil: Profil | null;
  pesees: Pesee[];
  flamme: Flamme | null;
  /** Ce que « Recommencer l'installation » a gardé (allergies, réglages) */
  garde: Partial<Profil>;
  /** Les journées Whoop récentes, pour la dépense mesurée */
  whoop: LigneWhoop[];
  /** Les aliments créés par l'utilisateur : leurs noms sont compris dans les refus */
  perso: Aliment[];
};

const formePesees = z.array(z.object({ date: jour, kg: kilos }));
const formeWhoop = z.array(z.object({ type: z.literal("cycle"), whoop_id: z.string(), jour, donnees: formeDonneesWhoop }));
const PESEES_MAX = 1000; // la limite d'une réponse de Supabase : les plus récentes d'abord

/** Une donnée illisible arrête la page : la prendre pour un compte vide ferait refaire l'installation par-dessus. */
function exiger<T>(quoi: string, forme: z.ZodType<T>, donnees: unknown): T {
  const lecture = lire(forme, donnees);
  if (lecture.ok) return lecture.donnees;
  throw new Error(`${quoi} illisible : ${lecture.erreurs.slice(0, 10).join(", ")}`);
}

export const lireProfil = cache(async (): Promise<DonneesProfil> => {
  const { id: compte } = await exigerUtilisateur();
  const supabase = await creerClient();
  const lueLe = new Date().toISOString();
  // 20 jours : les 14 utiles, plus de la marge pour le fuseau
  const debutWhoop = ajouterJours(cleDepuisDate(new Date()), -20);
  const [bloc, pesees, whoop, perso] = await Promise.all([
    supabase.from("profils").select("donnees").maybeSingle(),
    supabase.from("pesees").select("date:jour, kg").order("jour", { ascending: false }).limit(PESEES_MAX),
    supabase.from("whoop_donnees").select("type, whoop_id, jour, donnees").eq("type", "cycle").gte("jour", debutWhoop).limit(100),
    supabase.from("aliments_perso").select("donnees").limit(1000),
  ]);
  const panne = bloc.error ?? pesees.error ?? whoop.error ?? perso.error;
  if (panne) throw new Error(`Lecture du compte impossible (${panne.code})`);

  const donnees = exiger("Bloc du profil", z.record(z.string(), z.unknown()), bloc.data?.donnees ?? {});
  const depart = exiger("Départ", z.looseObject({ garde: z.record(z.string(), z.unknown()).optional() }).nullish(), donnees.depart);
  return {
    compte,
    lueLe,
    profil: donnees.profil ? exiger("Profil", formeProfil, migrerProfil(donnees.profil as AncienProfil)) : null,
    pesees: exiger("Pesées", formePesees, pesees.data).reverse(),
    flamme: exiger("Flamme", formeFlamme.nullish(), donnees.flamme) ?? null,
    garde: exiger("Réglages gardés", formeProfil.partial(), depart?.garde ?? {}),
    whoop: exiger("Données Whoop", formeWhoop, whoop.data),
    perso: exiger("Aliments perso", z.array(z.object({ donnees: formeAlimentPerso })), perso.data).map((l) => l.donnees),
  };
});
