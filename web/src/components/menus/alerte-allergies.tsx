import { lireAllergies, texteAlerteAllergies } from "@/lib/menus/allergies";
import type { Profil } from "@/lib/types";

/** À montrer partout où l'on choisit un plat : une allergie que l'appli n'a pas comprise */
export function AlerteAllergies({ profil }: { profil: Profil }) {
  const alerte = texteAlerteAllergies(lireAllergies(profil.coachNotes?.allergies));
  if (!alerte) return null;
  return (
    <p className="border-l-3 border-depasse pl-3 text-base text-depasse-texte">
      {alerte} Tu peux l’écrire autrement dans ton Profil.
    </p>
  );
}
