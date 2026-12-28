import { relireProfil } from "@/app/actions/profil";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Profil } from "@/lib/types";
import { envoyer } from "./envoyer";

/** Relit le compte avant d'écrire. Renvoie un message si ce n'est plus le même compte ou la même installation. */
export async function relire(compte: string): Promise<DonneesProfil | string> {
  try {
    const relu = await relireProfil();
    return relu.compte === compte ? relu : "Un autre compte est connecté. Recharge la page.";
  } catch {
    return "Ton compte est injoignable : rien n’est enregistré. Vérifie ta connexion, puis réessaie.";
  }
}

/**
 * Change un réglage du profil. Le profil est relu juste avant : une page restée ouverte
 * n'efface pas une allergie notée entre-temps sur un autre appareil.
 */
export async function changerProfil(compte: string, changer: (p: Profil) => Profil): Promise<string | null> {
  const relu = await relire(compte);
  if (typeof relu === "string") return relu;
  if (!relu.profil) return "Ton installation a été recommencée sur un autre appareil. Recharge la page.";
  return envoyer(compte, [{ table: "profils", action: "poser", cle: "profil", valeur: changer(relu.profil) }]);
}
