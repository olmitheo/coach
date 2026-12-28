import type { FrequenceSport, Profil } from "@/lib/types";
import { OBJECTIFS } from "./reglages";

/** Un profil tel qu'il a pu être enregistré par une ancienne version */
export type AncienProfil = Omit<Partial<Profil>, "objectif"> & { objectif?: string; activite?: string };

const ANCIENNES_ACTIVITES: Record<string, FrequenceSport> = { sedentaire: "0", legere: "1-2", moderee: "3-4", elevee: "5+" };

/** Met un ancien profil au format d'aujourd'hui, sans toucher à celui qu'on lui donne */
export function migrerProfil(ancien: AncienProfil): AncienProfil {
  const p: AncienProfil = { ...ancien };
  if (p.activite && !p.travail) {
    p.travail = "assis";
    p.sport = ANCIENNES_ACTIVITES[p.activite] || "1-2";
    delete p.activite;
  }
  if (!p.rythme) p.rythme = "normal";
  if (!p.jours) p.jours = [];
  // Objectifs retirés : « Perte de gras » devient « Perte de poids », « Force » devient « Maintien »
  if (p.objectif === "gras") p.objectif = "perte";
  if (p.objectif === "force") p.objectif = "maintien";
  if (p.sportNom === "Badminton ou padel") p.sportNom = "Padel";
  if (p.epreuve?.sport === "Badminton ou padel") p.epreuve = { ...p.epreuve, sport: "Padel" };
  if (!p.objectif || !(p.objectif in OBJECTIFS)) p.objectif = "perte";
  return p;
}
