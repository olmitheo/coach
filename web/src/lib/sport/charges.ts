import type { DonneesSport, LigneExercice, SeancePrevue } from "@/lib/types";
import { adaptation, arrondiMateriel, kgDepuisE1rm } from "./adaptation";
import { type VersionExercice, versionPourLieux } from "./exercices";
import { referenceSportBrute } from "./references";

// La charge de travail : pour faire les répétitions prévues en gardant 2 en réserve.

export function chargeConseillee(d: DonneesSport, idBase: string, reps: string | undefined, version: VersionExercice | null, adapt = adaptation(d)): number | null {
  if (!version || version.lieu !== "salle" || version.id !== idBase) return null;
  // La charge adaptée après les dernières séances, si elle est plus récente que la référence
  const adapte = adapt.charges[idBase];
  const ref = referenceSportBrute(d);
  const dateRef = ref.datesE1rm[idBase];
  if (adapte && (!dateRef || adapte.date >= dateRef)) {
    const cible = parseInt(reps ?? "", 10);
    if (!adapte.repsCible || !cible || cible === adapte.repsCible) return adapte.kg;
    return arrondiMateriel((adapte.kg * (1 + (adapte.repsCible + 2) / 30)) / (1 + (cible + 2) / 30));
  }
  return kgDepuisE1rm(ref, idBase, reps);
}

/**
 * La charge d'un exercice tout juste arrivé, sans référence : environ 80 % de celle de l'exercice
 * qu'il remplace, arrondie au 2,5 kg inférieur (barre ou haltères : par haltère).
 */
function chargeEstimee(d: DonneesSport, e: LigneExercice, v: VersionExercice | null, s: SeancePrevue | null, adapt = adaptation(d)): number | null {
  const ancien = s?.remplacements?.[e.id];
  if (!ancien || !v || v.lieu !== "salle" || v.id !== e.id) return null;
  if (["dips", "tractions"].includes(e.id)) return null; // au poids du corps : pas de charge à estimer
  const vAncien = versionPourLieux(ancien, ["salle"]);
  const c = chargeConseillee(d, ancien, e.reps, vAncien, adapt);
  if (!c || !vAncien) return null;
  // Haltères : dans le nom (« Développé incliné haltères ») ou dans l'exécution (squat gobelet : un haltère)
  const halteres = (x: VersionExercice) => /halt[eè]re/i.test(`${x.nom} ${x.execution || ""}`);
  let kg = c * 0.8;
  if (halteres(vAncien) && !halteres(v)) kg *= 2;
  if (!halteres(vAncien) && halteres(v)) kg /= 2;
  return Math.max(2.5, Math.floor(kg / 2.5) * 2.5);
}

/** La charge à afficher : la vraie si elle existe, sinon l'estimation */
export function chargeAffichee(d: DonneesSport, e: LigneExercice, v: VersionExercice | null, s: SeancePrevue | null, adapt = adaptation(d)): { kg: number; estimee: boolean } | null {
  const vraie = chargeConseillee(d, e.id, e.reps, v, adapt);
  if (vraie) return { kg: vraie, estimee: false };
  const est = chargeEstimee(d, e, v, s, adapt);
  return est ? { kg: est, estimee: true } : null;
}
