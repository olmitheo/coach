import { demanderWhoop } from "@/lib/donnees/demander-whoop";
import { lireEtat } from "./magasin";
import { synchroniser } from "./synchroniser";

const PAUSE = 15 * 60_000; // au plus une synchro Whoop automatique toutes les 15 minutes
let dernierEssai = 0;
let enCours: Promise<string | null> | null = null;

async function lancer(compte: string, aujourdhui: string): Promise<string | null> {
  dernierEssai = Date.now();
  const reponse = await demanderWhoop(compte, "synchroniser");
  if (typeof reponse === "string") return reponse;
  await synchroniser(aujourdhui);
  return null;
}

/** Fait lire Whoop par le serveur, puis relit le compte. Renvoie un message en cas d'échec. Une seule à la fois. */
export function synchroniserWhoop(compte: string, aujourdhui: string): Promise<string | null> {
  enCours ??= lancer(compte, aujourdhui).finally(() => {
    enCours = null;
  });
  return enCours;
}

/** À l'ouverture et au retour dans l'appli, si un Whoop est relié et si la dernière synchro date un peu */
export async function synchroniserWhoopSiBesoin(aujourdhui: string): Promise<void> {
  const copie = lireEtat().copie;
  const etat = copie?.whoopEtat;
  if (!etat || etat.aRenouveler || !navigator.onLine) return;
  const derniere = Math.max(dernierEssai, etat.derniereSynchro ? Date.parse(etat.derniereSynchro) : 0);
  if (Date.now() - derniere >= PAUSE) await synchroniserWhoop(copie.compte, aujourdhui);
}
