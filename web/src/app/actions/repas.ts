"use server";

import { rangerJournal } from "@/lib/calculs/journal";
import { jour as formeJour, lire } from "@/lib/formes/commun";
import { formeLignesRepas } from "@/lib/formes/repas";
import { exigerUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";
import type { JournalNote } from "@/lib/types";

/** Un jour trop ancien pour être dans la copie du téléphone. null : lecture impossible. */
export async function lireJourAncien(jour: string): Promise<JournalNote | null> {
  await exigerUtilisateur();
  if (!formeJour.safeParse(jour).success) return null;
  const supabase = await creerClient();
  const { data, error } = await supabase.from("lignes_repas")
    .select("id, jour, repas, ordre, aliment_id, mange, prevu, portion").eq("jour", jour).limit(500);
  const lignes = lire(formeLignesRepas, data);
  if (error || !lignes.ok) {
    console.error("Jour de repas illisible :", error?.code ?? "forme inattendue");
    return null;
  }
  return rangerJournal(lignes.donnees);
}
