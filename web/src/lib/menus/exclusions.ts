import { REPAS } from "@/lib/calculs/repas";
import type { Aliment, Profil } from "@/lib/types";
import { lireAllergies } from "./allergies";
import { type Recette, RECETTES } from "./recettes";
import { lireRefus } from "./refus";

// Les aliments à retirer des recettes : les refus (« je n'aime pas ») et les allergies.

export type Exclusions = { ids: Set<string>; inconnus: string[]; allergiesInconnues: string[] };

/** ids : aliments à éviter ; inconnus : tout ce qui n'a pas été compris ; allergiesInconnues : à montrer en alerte */
export function exclusionsMenus(p: Profil, perso: Aliment[] = []): Exclusions {
  const refus = lireRefus(p.coachNotes?.refus, perso);
  const allergies = lireAllergies(p.coachNotes?.allergies);
  return {
    ids: new Set([...refus.ids, ...allergies.ids]),
    inconnus: [...refus.inconnus, ...allergies.inconnues],
    allergiesInconnues: allergies.inconnues,
  };
}
export function recettePermise(r: Recette | undefined, { ids }: Pick<Exclusions, "ids">): r is Recette {
  return !!r && !r.ingredients.some(([a]) => ids.has(a));
}

/** Dans le Profil : ce que les refus et les allergies changent */
export function texteExclusions(p: Profil, perso: Aliment[] = []): string {
  const e = exclusionsMenus(p, perso);
  const retirees = RECETTES.filter((r) => !recettePermise(r, e)).length;
  const s = retirees > 1 ? "s" : "";
  return [
    retirees ? `${retirees} recette${s} sur ${RECETTES.length} retirée${s} de tes menus.` : "Sépare-les par des virgules. Les recettes concernées sont retirées des menus.",
    e.inconnus.length ? `Pas reconnu : ${e.inconnus.join(", ")}. Écris-le autrement, sinon les menus n’en tiennent pas compte.` : "",
    ...REPAS.filter((r) => retirees && ["petitdej", "collation"].includes(r.id) && RECETTES.filter((x) => x.repas === r.id && recettePermise(x, e)).length < 2)
      .map((r) => `Il reste trop peu de recettes pour le repas « ${r.nom.toLowerCase()} » : certains jours, il sera à choisir toi-même.`),
    p.coachNotes?.allergies ? "En cas d’allergie, vérifie toujours les étiquettes : l’appli ne connaît pas les traces." : "",
  ].filter(Boolean).join(" ");
}
