import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import { lireNombre } from "@/lib/calculs/nombres";
import type { DonneesSport, Seance, SeanceEnCours, SeancePrevue, SerieFaite } from "@/lib/types";
import type { Adaptation } from "./adaptation";
import { hautFourchette } from "./adaptation";
import { chargeAffichee } from "./charges";
import { exerciceDouloureux } from "./douleurs";
import { EXERCICES, exercicePourAffichage, lieuxPoidsDuCorps } from "./exercices";
import { lireFin, type Lecture, type Textes } from "./saisies";

// La séance de muscu en cours. Elle a déjà l'identifiant qu'aura la séance notée : finie sur
// deux appareils, elle ne compte qu'une fois. Voir docs/hors-ligne.md.

type Brouillon = SeanceEnCours["donnees"];

/** Une séance qui commence : ses exercices, vérifiés comme à l'affichage, et leurs séries à cocher */
export function commencer(d: DonneesSport, prevu: SeancePrevue, date: string, adapt: Adaptation): Brouillon {
  const circuit = prevu.mode === "poids";
  const pris = new Set<string>();
  const exercices = (prevu.exercices ?? []).flatMap((e) => {
    const v = exercicePourAffichage(d.profil, e.id, pris, circuit ? lieuxPoidsDuCorps(d.profil) : null);
    if (!v) return [];
    pris.add(v.id);
    if (exerciceDouloureux(d.seances, e.id, date)) return [];
    const kg = circuit ? null : chargeAffichee(d, e, v, prevu, adapt)?.kg ?? null;
    const serie: SerieFaite = { kg, reps: hautFourchette(e.reps) || e.reps || null, fait: false };
    return [{
      id: e.id, nom: v.nom, reps: e.reps, repos: e.repos,
      avecKg: !circuit && v.lieu === "salle" && v.id === e.id && ["haut", "bas"].includes(EXERCICES[e.id]?.cat ?? ""),
      series: Array.from({ length: e.series || 1 }, () => ({ ...serie })),
    }];
  });
  return { planId: prevu.id, date, titre: prevu.titre, focus: prevu.focus, duree: prevu.duree, circuit, exercices };
}

/** Change une série. n : son numéro, à partir de 0. */
export const changerSerie = (b: Brouillon, exercice: string, n: number, change: Partial<SerieFaite>): Brouillon => ({
  ...b, exercices: b.exercices.map((e) => (e.id === exercice ? { ...e, series: e.series.map((s, i) => (i === n ? { ...s, ...change } : s)) } : e)),
});

/** Une valeur impossible est vide : elle ne doit pas bloquer l'envoi du reste */
const borne = (n: number | null, max: number) => (n && n > 0 && n <= max ? n : null);
export const lireKg = (texte: string) => borne(lireNombre(texte), 500);
/** Un nombre, ou un texte comme « 45 s » si l'exercice se compte ainsi */
export const lireReps = (texte: string, prevues: string | undefined): number | string | null =>
  hautFourchette(prevues) || /^\d+([,.]\d+)?$/.test(texte.trim()) ? borne(lireNombre(texte), 500) : texte.trim().slice(0, 20) || null;

export const nombreCochees = (b: Brouillon) => b.exercices.flatMap((e) => e.series).filter((s) => s.fait).length;

/** La fin de la séance : ce qui est coché, le ressenti et la douleur */
export function finir(b: Brouillon, t: Textes): Lecture {
  const fin = lireFin(t);
  if (fin.erreur !== undefined) return fin;
  const series: NonNullable<Seance["series"]> = Object.fromEntries(b.exercices.filter((e) => e.series.some((s) => s.fait)).map((e) => [e.id, e.series]));
  return { donnees: {
    date: b.date, statut: "fait", type: "muscu", focus: b.focus, duree: b.duree, planId: b.planId,
    ...(Object.keys(series).length ? { series } : {}), ...fin.donnees,
  } };
}

export const demandeBrouillon = (id: string, donnees: Brouillon): DemandeHorsLigne => ({ table: "seance_en_cours", action: "poser", cle: id, valeur: donnees });
/** Finie, abandonnée ou remplacée : elle ne redevient jamais « en cours » */
export const demandeFermer = (id: string): DemandeHorsLigne => ({ table: "seance_en_cours", action: "supprimer", cle: id });
