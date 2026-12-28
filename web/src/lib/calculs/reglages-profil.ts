import type { Profil } from "@/lib/types";
import { terminerPause } from "./parcours";
import type { Brouillon } from "./questions";

// Les réglages du Profil. Un autre appareil a pu changer le compte entre-temps :
// on repart toujours du profil relu, et on n'y change que ce qui a été demandé.

/** Une pause dont la date de fin est passée devient une semaine de reprise, même si l'appli n'a pas été ouverte ce jour-là */
export function finirPausePassee(p: Profil, aujourdhui: string): Profil {
  return p.pause?.fin && p.pause.fin < aujourdhui ? terminerPause(p, p.pause.fin).profil : p;
}

const DES_QUESTIONS = [
  "objectif", "rythme", "poidsVise", "epreuve", "sexe", "age", "taille", "poids", "travail", "depenseBracelet",
  "sport", "sportNom", "sportAutre", "intensite", "jours", "preferencesSport",
] as const satisfies (keyof Profil)[];

/** Les réponses aux questions, posées sur le profil relu : allergies, pause et parcours viennent du compte */
export function reponsesSurProfil(brouillon: Brouillon & Profil, relu: Profil): Brouillon & Profil {
  const p: Record<string, unknown> = { ...relu };
  for (const c of DES_QUESTIONS) {
    if (brouillon[c] === undefined) delete p[c];
    else p[c] = brouillon[c];
  }
  // Une nouvelle dépense de bracelet remplace un ajustement accepté auparavant
  if ((brouillon.depenseBracelet || null) !== (relu.depenseBracelet || null)) delete p.depenseAjustee;
  return p as Brouillon & Profil;
}

export type Notes = { allergies?: string; refus?: string };
/** Seules les lignes données changent : écrire un refus ne touche pas aux allergies */
export function avecNotes(p: Profil, notes: Notes): Profil {
  const ecrites = Object.entries(notes).filter(([, v]) => v !== undefined).map(([c, v]) => [c, v.trim()]);
  return { ...p, coachNotes: { ...p.coachNotes, ...Object.fromEntries(ecrites) } };
}
