"use server";

import { calculerLiens } from "@/lib/calculs/liens";
import { lireHistorique } from "@/lib/donnees/lire-historique";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { jour } from "@/lib/formes/commun";
import type { Remarques } from "@/lib/horsligne/base";
import { exigerAccord } from "@/lib/donnees/accord-compte";

const fuseauConnu = (fuseau: string) => {
  try {
    return !!new Intl.DateTimeFormat("fr-FR", { timeZone: fuseau });
  } catch {
    return false;
  }
};

/** « Ce qu'on remarque », sur plusieurs mois de données. De simples comparaisons, sans IA. null : calcul impossible. */
export async function calculerRemarques(compte: string, aujourdhui: string, fuseau: string): Promise<Omit<Remarques, "version"> | null> {
  const { id } = await exigerAccord();
  if (compte !== id || !jour.safeParse(aujourdhui).success || typeof fuseau !== "string" || !fuseauConnu(fuseau)) return null;
  try {
    const [d, { whoop, journal }] = await Promise.all([lireProfil(), lireHistorique(aujourdhui)]);
    if (!d.profil) return null;
    const { liste, details } = calculerLiens({ profil: d.profil, pesees: d.pesees, journal, aliments: d.perso, seances: d.sport.seances }, whoop, aujourdhui, fuseau);
    const jours = (type: string) => [...new Set(whoop.filter((l) => l.type === type).map((l) => l.jour))].sort();
    const nuits = jours("sommeil");
    return {
      compte, date: aujourdhui, historique: d.whoopEtat?.derniereSynchro ? d.whoopEtat.connecteLe : null,
      liste: liste.map((l) => l.texte), details, nuits: nuits.length, recups: jours("recuperation").length, depuis: nuits[0] ?? null,
    };
  } catch (erreur) {
    console.error("Remarques impossibles :", erreur instanceof Error ? erreur.message : "erreur inconnue");
    return null;
  }
}
