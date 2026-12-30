import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import { ajouter } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";
import { envoyer } from "./envoyer";

/** Ce que l'appli prépare toute seule (menus, semaine de sport). Pas de message : en cas d'échec, elle refera pareil à la prochaine ouverture. */
export async function garder(compte: string, demandes: DemandeHorsLigne[]) {
  try {
    await ajouter(compte, demandes);
    void vider(compte);
  } catch {
    await envoyer(compte, demandes);
  }
}
