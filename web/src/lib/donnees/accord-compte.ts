import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { etatAccord, VERSIONS_ACCORD, type EtatAccord, type TypeAccord } from "@/lib/accord";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

/** L'accord de la personne connectée. Illisible : une erreur, jamais un accord supposé. */
export const lireAccord = cache(async (type: TypeAccord): Promise<EtatAccord> => {
  const supabase = await creerClient();
  const { data, error } = await supabase.from("consentements").select("version, accorde").eq("type", type)
    .order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(`Accord illisible (${error.code})`);
  return etatAccord(type, data);
});

/** À appeler dans chaque page et chaque action qui touche aux données : connecté, et d'accord. */
export async function exigerAccord() {
  const utilisateur = await exigerUtilisateur();
  if ((await lireAccord("sante")) !== "donne") redirect("/accord");
  return utilisateur;
}

/** Note une décision. La date vient de la base. false : pas enregistrée. */
export async function noterAccord(type: TypeAccord, accorde: boolean): Promise<boolean> {
  const supabase = await creerClient();
  const { error } = await supabase.from("consentements").insert({ type, version: VERSIONS_ACCORD[type], accorde });
  if (error) console.error("Accord non enregistré :", error.code);
  return !error;
}
