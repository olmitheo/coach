import { relireProfil } from "@/app/actions/profil";
import { donneesDuJour } from "@/lib/calculs/jour";
import { envoyer, type Demande } from "@/lib/donnees/envoyer";
import { effacements, garderCopie, lireEtat, noterOuverture, oublierOuvertures, relireTelephone } from "./magasin";
import { vider } from "./vider";

/**
 * À l'ouverture et au retour dans l'appli : envoie ce qui attend, relit le compte, le fait avancer au jour
 * d'aujourd'hui (flamme, pause finie, palier, phase) et garde la copie. Sans réseau, note seulement l'ouverture.
 */
export async function synchroniser(aujourdhui: string): Promise<void> {
  if (!lireEtat().pret) await relireTelephone();
  const debut = effacements();
  const connu = lireEtat().copie?.compte;
  if (connu) await vider(connu);
  const lu = await relireProfil().catch(() => null);
  if (debut !== effacements()) return;
  if (!lu) return connu ? noterOuverture(connu, aujourdhui) : undefined;
  if (lu.compte !== connu) await vider(lu.compte); // ce que ce compte avait laissé sur ce téléphone
  if (!lu.profil) return garderCopie(lu); // installation pas encore faite

  const ouvertures = lireEtat().ouvertures.filter((o) => o.compte === lu.compte).map((o) => o.jour);
  const jour = donneesDuJour({ ...lu, profil: lu.profil, ouvertures }, aujourdhui);
  const demandes: Demande[] = [];
  if (jour.profilChange) demandes.push({ table: "profils", action: "poser", cle: "profil", valeur: jour.profil });
  if (jour.flammeChange) demandes.push({ table: "profils", action: "poser", cle: "flamme", valeur: jour.flamme });
  const erreur = demandes.length ? await envoyer(lu.compte, demandes) : null;
  if (debut !== effacements()) return;
  if (erreur) return garderCopie(lu);
  await oublierOuvertures(lu.compte);
  await garderCopie({ ...lu, profil: jour.profil, flamme: jour.flamme });
}
