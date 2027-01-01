"use server";

import { redirect } from "next/navigation";
import type { EtatFormulaire } from "@/lib/compte";
import { noterAccord } from "@/lib/donnees/accord-compte";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

export async function donnerAccord(_: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerUtilisateur();
  if (formulaire.get("accord") !== "oui") return { erreur: "Coche la case pour continuer." };
  if (!(await noterAccord("sante", true))) return { erreur: "Ton accord n’est pas enregistré. Réessaie dans un instant." };
  redirect("/");
}

/** L'accord est retiré, et plus aucun rappel ne part. Renvoie un message en cas d'échec, sinon null. */
export async function retirerAccord(compte: string): Promise<string | null> {
  const { id } = await exigerUtilisateur();
  if (compte !== id) return "Un autre compte est connecté. Recharge la page.";
  // Les rappels d'abord : si la suite échoue, l'accord est encore là et on peut recommencer
  const supabase = await creerClient();
  for (const table of ["notif_prevues", "notif_abonnements"] as const) {
    const { error } = await supabase.from(table).delete().eq("user_id", id);
    if (error) {
      console.error(`Retrait de l’accord, ${table} :`, error.code);
      return "Ton accord n’est pas retiré. Réessaie dans un instant.";
    }
  }
  return (await noterAccord("sante", false)) ? null : "Ton accord n’est pas retiré. Réessaie dans un instant.";
}
