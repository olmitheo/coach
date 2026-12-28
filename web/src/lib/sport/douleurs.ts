import { ajouterJours } from "@/lib/calculs/dates";
import type { Seance } from "@/lib/types";
import { EXERCICES } from "./exercices";

type Zone = { texte: string; nom: string; mvts: string[]; ids?: string[]; course?: boolean };
/** Les zones de douleur et les exercices qui les sollicitent */
export const ZONES_DOULEUR: Record<string, Zone | undefined> = {
  genou: { texte: "au genou", nom: "Genou", mvts: ["squat", "unilateral"], ids: ["corde", "burpees", "deplacements-padel", "mountain-climbers"], course: true },
  dos: { texte: "au dos", nom: "Dos", mvts: ["charniere"], ids: ["squat-barre", "developpe-militaire", "rowing-haltere", "burpees", "good-morning"] },
  epaule: { texte: "à l’épaule", nom: "Épaule", mvts: ["pousser", "epaules"], ids: ["tractions", "pike-hold"] },
  cheville: { texte: "à la cheville", nom: "Cheville", mvts: ["unilateral", "mollets"], ids: ["corde", "burpees", "deplacements-padel", "mountain-climbers"], course: true },
  hanche: { texte: "à la hanche", nom: "Hanche", mvts: ["squat", "unilateral", "charniere"], course: true },
  coude: { texte: "au coude ou au poignet", nom: "Coude ou poignet", mvts: ["bras", "pousser"], ids: [] },
  autre: { texte: "", nom: "Ailleurs", mvts: [], ids: [] },
};
/** Les exercices concernés sont retirés pendant 5 jours */
export const JOURS_DOULEUR = 5;

export type DouleurActive = { zone: string; levee?: string; date: string; seanceId: string };

/** Les douleurs notées qui comptent encore à cette date */
export function douleursActives(seances: Seance[], date: string): DouleurActive[] {
  return seances.flatMap((s) => {
    const d = s.douleur;
    if (!d || s.date > date || date > ajouterJours(s.date, JOURS_DOULEUR) || (d.levee && d.levee <= date)) return [];
    return [{ ...d, date: s.date, seanceId: s.id }];
  });
}
export function exerciceDouloureux(seances: Seance[], id: string, date: string): boolean {
  const e = EXERCICES[id];
  if (!e) return false;
  return douleursActives(seances, date).some((d) => {
    const z = ZONES_DOULEUR[d.zone];
    return !!z && (z.mvts.includes(e.mvt) || (z.ids || []).includes(id));
  });
}
export function courseDeconseillee(seances: Seance[], date: string): DouleurActive | null {
  return douleursActives(seances, date).find((d) => ZONES_DOULEUR[d.zone]?.course) || null;
}
