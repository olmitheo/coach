import { REPAS } from "@/lib/calculs/noms-repas";
import type { Aliment, Profil } from "@/lib/types";
import { lireAllergies } from "./allergies";
import { type LectureAliments, neDitRien } from "./mots";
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

/** Dans le Profil : ce que les refus et les allergies changent, phrase par phrase (vide : rien à dire) */
export function phrasesExclusions(p: Profil, perso: Aliment[] = []) {
  const e = exclusionsMenus(p, perso);
  const retirees = RECETTES.filter((r) => !recettePermise(r, e)).length;
  const s = retirees > 1 ? "s" : "";
  return {
    recettes: retirees ? `${retirees} recette${s} sur ${RECETTES.length} retirée${s} de tes menus.` : "Sépare-les par des virgules. Les recettes concernées sont retirées des menus.",
    inconnus: e.inconnus.length ? `Pas reconnu : ${e.inconnus.join(", ")}. Écris-le autrement, sinon les menus n’en tiennent pas compte.` : "",
    manque: REPAS.filter((r) => retirees && ["petitdej", "collation"].includes(r.id) && RECETTES.filter((x) => x.repas === r.id && recettePermise(x, e)).length < 2)
      .map((r) => `Il reste trop peu de recettes pour le repas « ${r.nom.toLowerCase()} » : certains jours, il sera à choisir toi-même.`).join(" "),
    etiquettes: p.coachNotes?.allergies ? "En cas d’allergie, vérifie toujours les étiquettes : l’appli ne connaît pas les traces." : "",
  };
}

export function texteExclusions(p: Profil, perso: Aliment[] = []): string {
  return Object.values(phrasesExclusions(p, perso)).filter(Boolean).join(" ");
}

/** Sous le champ où l'on écrit : ce qui a été compris. noms : le nom de chaque ingrédient des recettes. */
export function phraseCompris(texte: string, { ids, inconnus }: LectureAliments, noms: Record<string, string>): string {
  if (neDitRien(texte)) return "";
  if (ids.size) return `Retiré de tes menus : ${[...ids].map((id) => noms[id] ?? id).sort((a, b) => a.localeCompare(b, "fr")).join(", ")}.`;
  if (inconnus.length) return ""; // l'alerte « pas reconnu » le dit déjà
  return "Rien à retirer : aucune recette n’en contient.";
}
