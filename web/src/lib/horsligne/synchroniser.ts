import { relireProfil } from "@/app/actions/profil";
import { donneesDuJour } from "@/lib/calculs/jour";
import { envoyer, envoyerPlusieurs, type Demande } from "@/lib/donnees/envoyer";
import { demandesWhoop } from "@/lib/sport/importer-whoop";
import { effacements, garderCopie, lireEtat, noterOuverture, oublierOuvertures, relireTelephone } from "./magasin";
import { vider } from "./vider";

let relu = false;
/** Le compte a été relu depuis l'ouverture de l'appli : la copie n'est pas une vieille copie */
export const compteRelu = () => relu;

/**
 * À l'ouverture et au retour dans l'appli : envoie ce qui attend, relit le compte, le fait avancer au jour
 * d'aujourd'hui (flamme, pause finie, palier, phase) et garde la copie. Sans réseau, note seulement l'ouverture.
 */
export async function synchroniser(aujourdhui: string): Promise<void> {
  if (!lireEtat().pret) await relireTelephone();
  const debut = effacements();
  const connu = lireEtat().copie?.compte;
  if (connu) await vider(connu);
  let lu = await relireProfil().catch(() => null);
  if (debut !== effacements()) return;
  relu ||= !!lu;
  if (!lu) return connu ? noterOuverture(connu, aujourdhui) : undefined;
  if (lu.compte !== connu) await vider(lu.compte); // ce que ce compte avait laissé sur ce téléphone
  if (!lu.profil) return garderCopie(lu); // installation pas encore faite

  const { compte } = lu;
  const ouvertures = lireEtat().ouvertures.filter((o) => o.compte === compte).map((o) => o.jour);
  let jour = donneesDuJour({ ...lu, profil: lu.profil, ouvertures }, aujourdhui);
  // Les nouvelles séances Whoop. Pas tant que ce téléphone a des changements en attente : ils passent avant.
  const importees = lireEtat().file.some((e) => e.compte === compte && e.etat === "attente") ? [] : demandesWhoop({ ...lu, profil: jour.profil }, aujourdhui);
  if (importees.length && (await envoyerPlusieurs(compte, importees))) {
    const relu = await relireProfil().catch(() => null);
    if (debut !== effacements()) return;
    if (relu?.compte === compte && relu.profil) {
      lu = relu;
      jour = donneesDuJour({ ...relu, profil: relu.profil, ouvertures }, aujourdhui);
    }
  }
  const demandes: Demande[] = [];
  if (jour.profilChange) demandes.push({ table: "profils", action: "poser", cle: "profil", valeur: jour.profil });
  if (jour.flammeChange) demandes.push({ table: "profils", action: "poser", cle: "flamme", valeur: jour.flamme });
  const erreur = demandes.length ? await envoyer(lu.compte, demandes) : null;
  if (debut !== effacements()) return;
  if (erreur) return garderCopie(lu);
  await oublierOuvertures(lu.compte);
  await garderCopie({ ...lu, profil: jour.profil, flamme: jour.flamme });
}
