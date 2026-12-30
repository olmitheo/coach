import { ajouterJours, ecartEnJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, NiveauSport, Profil } from "@/lib/types";
import { seanceRealisee, TYPES_REELS } from "./bases";
import { avecReglages } from "./reglages";

export type PropositionNiveau = { discipline: "muscu" | "course"; cle: "niveauMuscu" | "niveauCourse"; actuel: NiveauSport; suivant: NiveauSport };

/**
 * Passer au niveau supérieur : proposé quand les séances d'une discipline sont notées « faciles »
 * 3 semaines de suite (au moins 2 faciles par semaine, aucune difficile).
 */
export function propositionNiveau(d: DonneesSport, aujourdhui: string): PropositionNiveau | null {
  const r = d.profil.sportReglages;
  if (!r) return null;
  const lundi = lundiDe(aujourdhui);
  for (const discipline of ["muscu", "course"] as const) {
    const cle = discipline === "muscu" ? "niveauMuscu" : "niveauCourse";
    if (r[cle] === "habitue") continue;
    const vue = r.propositionVue?.[discipline];
    if (vue && ecartEnJours(vue, aujourdhui) < 14) continue;
    const ok = [1, 2, 3].every((k) => {
      const l = ajouterJours(lundi, -7 * k);
      const liste = d.seances.filter((s) => s.date >= l && s.date <= ajouterJours(l, 6) && seanceRealisee(s)
        && (discipline === "muscu" ? ["muscu", "test"].includes(s.type) : TYPES_REELS[s.type]?.course || s.type === "cardio"));
      return liste.filter((s) => s.ressenti === "facile").length >= 2 && !liste.some((s) => s.ressenti === "difficile");
    });
    if (ok) return { discipline, cle, actuel: r[cle], suivant: r[cle] === "debutant" ? "pratique" : "habitue" };
  }
  return null;
}

export const niveauAccepte = (p: Profil, n: PropositionNiveau, aujourdhui: string): Profil => avecReglages(p, { [n.cle]: n.suivant }, aujourdhui);
/** Reproposé dans 14 jours au plus tôt */
export const niveauPlusTard = (p: Profil, n: PropositionNiveau, aujourdhui: string): Profil =>
  avecReglages(p, { propositionVue: { ...p.sportReglages?.propositionVue, [n.discipline]: aujourdhui } }, aujourdhui);
