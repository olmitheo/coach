import { relireProfil } from "@/app/actions/profil";
import { donneesDuJour } from "@/lib/calculs/jour";
import { envoyer, type Demande } from "./envoyer";

/**
 * À l'ouverture : enregistre la flamme du jour, et ce que la date a changé dans le profil
 * (pause finie, palier atteint, nouvelle phase). Renvoie true si quelque chose a changé.
 */
export async function avancerLeJour(aujourdhui: string): Promise<boolean> {
  const { compte, profil, pesees, flamme } = await relireProfil();
  if (!profil) return false; // installation pas encore faite
  const jour = donneesDuJour({ profil, pesees, flamme }, aujourdhui);
  const demandes: Demande[] = [];
  if (jour.profilChange) demandes.push({ table: "profils", action: "poser", cle: "profil", valeur: jour.profil });
  if (jour.flammeChange) demandes.push({ table: "profils", action: "poser", cle: "flamme", valeur: jour.flamme });
  if (!demandes.length) return false;
  const erreur = await envoyer(compte, demandes);
  if (erreur) throw new Error(erreur);
  return true;
}
