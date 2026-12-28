"use server";

import { apresRecommencer } from "@/lib/calculs/recommencer";
import type { Json } from "@/lib/database.types";
import { lireProfil, type DonneesProfil } from "@/lib/donnees/lire-profil";
import { jour } from "@/lib/formes/commun";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

const PANNE = "Rien n’est effacé. Réessaie dans un instant.";

/** Le profil tel qu'il est maintenant dans le compte, juste avant de le changer */
export async function relireProfil(): Promise<DonneesProfil> {
  await exigerUtilisateur();
  return lireProfil();
}

/** Efface le programme et le suivi, tout ou rien. Renvoie un message en cas d'échec, sinon null. */
export async function recommencerInstallation(compte: string, aujourdhui: string): Promise<string | null> {
  const { id } = await exigerUtilisateur();
  if (compte !== id) return "Un autre compte est connecté. Recharge la page.";
  if (!jour.safeParse(aujourdhui).success) return PANNE;

  const supabase = await creerClient();
  const { data, error } = await supabase.from("profils").select("donnees").maybeSingle();
  const donnees = data?.donnees ?? {};
  if (error || typeof donnees !== "object" || Array.isArray(donnees)) {
    console.error("Recommencer, lecture impossible :", error?.code ?? "forme inattendue");
    return PANNE;
  }
  const { error: panne } = await supabase.rpc("recommencer_installation", {
    p_donnees: apresRecommencer(donnees, aujourdhui, new Date().toISOString()) as Json,
  });
  if (panne) {
    console.error("Recommencer impossible :", panne.code);
    return PANNE;
  }
  return null;
}
