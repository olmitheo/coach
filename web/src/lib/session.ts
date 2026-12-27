import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { creerClient } from "@/lib/supabase/server";

/** La personne connectée, ou null. La signature de la session est vérifiée. */
export const lireUtilisateur = cache(async () => {
  const supabase = await creerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/** À appeler dans chaque page privée et chaque action privée : le proxy seul ne suffit pas. */
export async function exigerUtilisateur() {
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) redirect("/connexion");
  return utilisateur;
}
