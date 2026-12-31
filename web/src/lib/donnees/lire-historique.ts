import "server-only";

import { ajouterJours } from "@/lib/calculs/dates";
import { rangerJournal } from "@/lib/calculs/journal";
import { lire } from "@/lib/formes/commun";
import { formeLignesRepas } from "@/lib/formes/repas";
import { creerClient } from "@/lib/supabase/server";
import type { JournalNote, LigneWhoop } from "@/lib/types";
import { lignesWhoop } from "./lire-profil";

// Un long passé, pour « Ce qu'on remarque ». Trop lourd pour la copie du téléphone.

const JOURS_WHOOP = 200;
const JOURS_DE_REPAS = 400;
const PAR_PAGE = 1000;
const PAGES_MAX = 20;

type Page = { data: unknown[] | null; error: { code: string } | null };
/** Toutes les pages, ou une erreur : un passé coupé donnerait des comparaisons fausses */
async function toutLire(page: (debut: number, fin: number) => PromiseLike<Page>): Promise<unknown[]> {
  const lignes: unknown[] = [];
  for (let n = 0; n < PAGES_MAX; n += 1) {
    const { data, error } = await page(n * PAR_PAGE, (n + 1) * PAR_PAGE - 1);
    if (error || !data) throw new Error(`Historique impossible à lire (${error?.code})`);
    lignes.push(...data);
    if (data.length < PAR_PAGE) return lignes;
  }
  throw new Error("Historique trop long");
}

export async function lireHistorique(aujourdhui: string): Promise<{ whoop: LigneWhoop[]; journal: JournalNote }> {
  const supabase = await creerClient();
  const [whoop, repas] = await Promise.all([
    toutLire((debut, fin) => supabase.from("whoop_donnees").select("type, whoop_id, jour, donnees")
      .gte("jour", ajouterJours(aujourdhui, -JOURS_WHOOP)).order("jour").order("type").order("whoop_id").range(debut, fin)),
    toutLire((debut, fin) => supabase.from("lignes_repas").select("id, jour, repas, ordre, aliment_id, mange, prevu, portion")
      .gte("jour", ajouterJours(aujourdhui, -JOURS_DE_REPAS)).lte("jour", aujourdhui).order("jour").order("id").range(debut, fin)),
  ]);
  const lignes = lire(formeLignesRepas, repas);
  if (!lignes.ok) throw new Error(`Repas illisibles : ${lignes.erreurs.slice(0, 10).join(", ")}`);
  return { whoop: lignesWhoop(whoop), journal: rangerJournal(lignes.donnees) };
}
