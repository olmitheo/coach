import { lundiDe } from "@/lib/calculs/dates";
import { donneesDuJour } from "@/lib/calculs/jour";
import { appliquer } from "@/lib/horsligne/appliquer";
import { lireEtat } from "@/lib/horsligne/magasin";
import { majSemaines } from "@/lib/sport/demandes";
import { donneesSport } from "@/lib/sport/ranger-sport";
import { demanderNotifications } from "./demander";
import { rappelsAPrevoir } from "./rappels";
import { fuseauDuTelephone } from "./telephone";

let dejaEnvoye = "";

/** Envoie la liste des rappels à venir, si elle a changé. Ce qui est fait n'y est plus. Un échec : on réessaiera au prochain changement. */
export async function programmerRappels(aujourdhui: string): Promise<void> {
  const { copie, file } = lireEtat();
  if (!copie?.profil) return;
  const compte = appliquer(copie, file);
  const { profil } = donneesDuJour({ ...compte, profil: copie.profil }, aujourdhui);
  const base = donneesSport(profil, compte.sport);
  const d = profil.sportReglages ? { ...base, plansSport: majSemaines(base, aujourdhui, lundiDe(aujourdhui)) } : base;
  const rappels = rappelsAPrevoir({ ...compte, d }, aujourdhui, Date.now(), fuseauDuTelephone());
  const signature = JSON.stringify([copie.compte, rappels]);
  if (signature === dejaEnvoye) return;
  const reponse = await demanderNotifications(copie.compte, { action: "programmer", rappels });
  if (typeof reponse !== "string") dejaEnvoye = signature;
}
