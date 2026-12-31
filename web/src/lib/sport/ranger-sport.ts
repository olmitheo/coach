import { ajouterJours, cleDepuisDate, lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, PlanSemaine, PlansSport, Profil, ReferenceMuscu, ReferencesSport, Seance, SeanceEnCours, SeancePrevue } from "@/lib/types";

// Ranger le sport lu dans le compte.

type Reference = ReferenceMuscu | (NonNullable<ReferencesSport["course"]> & { date?: string });
/** Une ligne de references_sport. cle : un exercice, ou « course ». */
export type LigneReference<R = Reference> = {
  cle: string;
  /** Tapée dans les réglages */
  saisie: R | null;
  saisie_le: string | null;
  /** Apprise en notant une séance */
  seance: R | null;
  seance_le: string | null;
};
export const CLE_COURSE = "course";

/** Tout le sport du compte, sauf ce qui est dans le profil */
export type SportCompte = {
  /** Toutes : les charges conseillées rejouent l'historique */
  seances: Seance[];
  tournois: string[];
  plansSport: PlansSport;
  /** L'heure de la dernière version de chaque semaine */
  semainesLe: Record<string, string>;
  references: LigneReference[];
  /** L'heure de la dernière version des séances récentes */
  seancesLe: Record<string, string>;
  enCours: SeanceEnCours | null;
};
export const SPORT_VIDE: SportCompte = { seances: [], tournois: [], plansSport: {}, semainesLe: {}, references: [], seancesLe: {}, enCours: null };

/** Dans l'ordre des jours, puis dans celui où elles ont été notées : le même sur tous les appareils */
export const rangerSeances = (seances: Seance[]): Seance[] =>
  [...seances].sort((a, b) => a.date.localeCompare(b.date) || Date.parse(a.noteeLe ?? a.date) - Date.parse(b.noteeLe ?? b.date) || (a.id < b.id ? -1 : 1));

/** L'écran remonte de 8 semaines, plus une de marge pour le fuseau */
const SEMAINES_COMPLETES = 9;

/** Une vieille semaine ne s'affiche plus : on garde seulement ce qui sert à calculer les charges */
export function allegerSemaine(plan: PlanSemaine): PlanSemaine {
  const jours = Object.entries(plan.jours).map(([jour, { id, type, intensite, titre, sorte, mode, exercices }]): [string, SeancePrevue] => [jour, {
    id, type, intensite, titre, sorte, mode, exercices: exercices?.map((e) => ({ id: e.id, series: e.series, reps: e.reps })),
  }]);
  return { ...plan, jours: Object.fromEntries(jours) };
}

export function rangerSemaines(lignes: { lundi: string; donnees: PlanSemaine; modifie_le: string }[], aujourdhui: string): Pick<SportCompte, "plansSport" | "semainesLe"> {
  const debut = ajouterJours(lundiDe(aujourdhui), -7 * SEMAINES_COMPLETES);
  return {
    plansSport: Object.fromEntries(lignes.map((l) => [l.lundi, l.lundi < debut ? allegerSemaine(l.donnees) : l.donnees])),
    semainesLe: Object.fromEntries(lignes.map((l) => [l.lundi, l.modifie_le])),
  };
}

/** Entre la valeur saisie et celle apprise : la plus récente, d'après leur jour, puis leur heure d'enregistrement */
function plusRecente(l: LigneReference): Reference | null {
  if (!l.saisie || !l.seance) return l.saisie ?? l.seance;
  const [a, b] = [l.saisie.date ?? "", l.seance.date ?? ""];
  if (a !== b) return a > b ? l.saisie : l.seance;
  return Date.parse(l.seance_le ?? "") > Date.parse(l.saisie_le ?? "") ? l.seance : l.saisie;
}

/** Les références telles que les calculs les attendent */
export function composerReferences(lignes: LigneReference[]): ReferencesSport {
  const refs = { course: {} as NonNullable<ReferencesSport["course"]>, muscu: {} as Record<string, ReferenceMuscu> };
  for (const l of lignes) {
    const valeur = plusRecente(l);
    if (l.cle !== CLE_COURSE) {
      if (valeur) refs.muscu[l.cle] = valeur as ReferenceMuscu;
      continue;
    }
    // Les temps viennent des réglages ; une séance n'apprend que l'allure facile
    const facile = [valeur, l.saisie, l.seance].map((x) => (x as { facile?: number } | null)?.facile).find((x) => x);
    refs.course = Object.fromEntries(Object.entries({ ...l.saisie, facile }).filter(([c, v]) => c !== "date" && v !== undefined));
  }
  return refs;
}

/**
 * Le jour où les références ont été changées à la main : une séance test faite depuis n'est pas redemandée.
 * Il vient de la table, pas du profil. ancien : celui noté par l'ancienne appli.
 */
export function dateReferences(lignes: LigneReference[], ancien?: string): string | undefined {
  const jours = lignes.map((l) => (l.saisie ? l.saisie.date : l.saisie_le ? cleDepuisDate(new Date(l.saisie_le)) : undefined));
  return [ancien, ...jours].filter((j): j is string => !!j).sort().at(-1);
}

/** Ce dont les calculs du sport ont besoin. Les références viennent de leur table, jamais du profil. */
export function donneesSport(profil: Profil, { seances, tournois, plansSport, references }: SportCompte): DonneesSport {
  const r = profil.sportReglages;
  return {
    profil: r ? { ...profil, sportReglages: { ...r, references: composerReferences(references), referencesDate: dateReferences(references, r.referencesDate) } } : profil,
    seances, tournois, plansSport,
    referencesSaisies: references.filter((l) => l.saisie_le).map((l) => `${l.cle}:${l.saisie ? "oui" : "non"}`).sort(),
  };
}
