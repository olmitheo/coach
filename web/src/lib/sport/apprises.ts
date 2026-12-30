import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { DonneesSport, Profil, ReferenceMuscu, ReferencesSport, Seance } from "@/lib/types";
import { seanceRealisee } from "./bases";
import { CLE_COURSE, type LigneReference } from "./ranger-sport";
import { majReferencesDepuis } from "./references";

// Ce que les séances apprennent (charges, allure facile), dans la colonne « seance » de references_sport.
// Noter une séance ajoute sa part. L'annuler rejoue celles qui restent : l'ancienne valeur revient.

type Course = NonNullable<ReferencesSport["course"]> & { date?: string };
const ligneDe = (lignes: LigneReference[], cle: string) => lignes.find((l) => l.cle === cle);
const demande = (cle: string, seance: ReferenceMuscu | Course | null) => ({ table: "references_sport", action: "poser", cle, valeur: { seance } }) as DemandeHorsLigne;
/** Un jour d'avant la saisie laisserait gagner la valeur saisie, qui est déjà comptée dans l'allure apprise */
const jourCourse = (date: string, saisie: Course | null | undefined) => (saisie?.date && saisie.date > date ? saisie.date : date);

/** Une séance vient d'être notée : ce que le nouveau profil sait de plus. avant, apres : autour de majReferencesDepuis. */
export function demandesApprises(avant: Profil, apres: Profil, seance: Seance, lignes: LigneReference[]): DemandeHorsLigne[] {
  const [a, b] = [avant.sportReglages?.references, apres.sportReglages?.references];
  const demandes = Object.keys(seance.charges ?? {}).flatMap((id) => (b?.muscu?.[id] && b.muscu[id] !== a?.muscu?.[id] ? [demande(id, b.muscu[id])] : []));
  const facile = b?.course?.facile;
  if (facile && facile !== a?.course?.facile) demandes.push(demande(CLE_COURSE, { facile, date: jourCourse(seance.date, ligneDe(lignes, CLE_COURSE)?.saisie as Course | null) }));
  return demandes;
}

/** Quand une séance a été notée. Sans cette heure (ancienne appli) : son jour. */
export const noteeLe = (s: Seance) => Date.parse(s.noteeLe ?? s.date);

/** Les séances notées depuis la dernière saisie dans les réglages : elle compte déjà celles d'avant, ou les a oubliées */
function depuisSaisie(d: DonneesSport, ligne: LigneReference | undefined): Seance[] {
  const saisie = Date.parse(ligne?.saisie_le ?? "") || 0;
  return d.seances.filter((s) => seanceRealisee(s) && noteeLe(s) > saisie).sort((a, b) => noteeLe(a) - noteeLe(b));
}

function rejouerCharge(d: DonneesSport, ligne: LigneReference | undefined, id: string): ReferenceMuscu | null {
  const s = depuisSaisie(d, ligne).findLast((x) => x.charges?.[id]?.kg && x.charges[id].reps);
  return s?.charges ? { kg: s.charges[id].kg, reps: s.charges[id].reps, rir: 2, date: s.date, source: "seance" } : null;
}

function rejouerAllure(d: DonneesSport, ligne: LigneReference | undefined): Course | null {
  const r = d.profil.sportReglages;
  if (!r) return null;
  const saisie = ligne?.saisie as Course | null | undefined;
  let course: Course = { ...r.references?.course, facile: saisie?.facile };
  let apprise: Course | null = null;
  for (const s of depuisSaisie(d, ligne)) {
    // Celles de l'ancienne appli sont déjà comptées dans l'allure copiée
    if (s.type !== "footing" || !s.noteeLe) continue;
    const profil = { ...d.profil, sportReglages: { ...r, references: { ...r.references, course } } };
    const suite = majReferencesDepuis({ ...d, profil, seances: d.seances.filter((x) => noteeLe(x) <= noteeLe(s)) }, s).sportReglages?.references?.course ?? {};
    if (suite.facile && suite.facile !== course.facile) apprise = { facile: suite.facile, date: jourCourse(s.date, saisie) };
    course = suite;
  }
  return apprise;
}

/**
 * Une séance a été annulée, ou ses charges corrigées : seules ses références sont recalculées.
 * d : avec les séances qui restent. retiree : la séance telle qu'elle était.
 * L'ancienne appli gardait la valeur fausse, voir docs/defauts-calculs.md.
 */
export function demandesRejouees(d: DonneesSport, retiree: Seance, lignes: LigneReference[]): DemandeHorsLigne[] {
  if (!seanceRealisee(retiree)) return [];
  const cles = [...Object.keys(retiree.charges ?? {}), ...(retiree.type === "footing" ? [CLE_COURSE] : [])];
  return cles.flatMap((cle) => {
    const ligne = ligneDe(lignes, cle);
    const nouvelle = cle === CLE_COURSE ? rejouerAllure(d, ligne) : rejouerCharge(d, ligne, cle);
    const avant = ligne?.seance ?? null;
    const pareil = cle === CLE_COURSE ? (nouvelle as Course | null)?.facile === (avant as Course | null)?.facile : JSON.stringify(texteCharge(nouvelle)) === JSON.stringify(texteCharge(avant));
    return pareil ? [] : [demande(cle, nouvelle)];
  });
}
const texteCharge = (r: ReferenceMuscu | Course | null) => { const x = r as ReferenceMuscu | null; return x && [x.kg, x.reps, x.date]; };
