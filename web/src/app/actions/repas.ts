"use server";

import { ecartEnJours } from "@/lib/calculs/dates";
import { rangerJournal } from "@/lib/calculs/journal";
import { jour as formeJour, lire } from "@/lib/formes/commun";
import { formeLignesRepas } from "@/lib/formes/repas";
import { exigerAccord } from "@/lib/donnees/accord-compte";
import { creerClient } from "@/lib/supabase/server";
import type { JournalNote } from "@/lib/types";

const LIGNES_MAX = 1000; // la limite d'une réponse de Supabase

/** Des jours trop anciens pour être dans la copie du téléphone, une semaine au plus. null : lecture impossible. */
export async function lireJoursAnciens(debut: string, fin: string): Promise<JournalNote | null> {
  await exigerAccord();
  if (!formeJour.safeParse(debut).success || !formeJour.safeParse(fin).success) return null;
  const jours = ecartEnJours(debut, fin) + 1;
  if (jours < 1 || jours > 7) return null;
  const supabase = await creerClient();
  const { data, error } = await supabase.from("lignes_repas")
    .select("id, jour, repas, ordre, aliment_id, mange, prevu, portion").gte("jour", debut).lte("jour", fin).limit(LIGNES_MAX);
  const lignes = lire(formeLignesRepas, data);
  // Une réponse pleine est peut-être coupée : mieux vaut ne rien montrer qu'un total faux
  if (error || !lignes.ok || lignes.donnees.length >= LIGNES_MAX) {
    console.error("Jours de repas illisibles :", error?.code ?? "forme ou nombre inattendu");
    return null;
  }
  return rangerJournal(lignes.donnees);
}
