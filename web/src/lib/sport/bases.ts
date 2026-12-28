import type { Ressenti, Seance } from "@/lib/types";
import { activiteLegereWhoop } from "./reconnaitre-whoop";

export const RESSENTIS: Record<Ressenti, string> = { facile: "Facile", correct: "Normal", difficile: "Dur" };

export const TYPES_REELS: Record<string, { nom: string; course?: boolean } | undefined> = {
  footing: { nom: "Footing", course: true }, fractionne: { nom: "Fractionné", course: true }, velo: { nom: "Vélo" }, rameur: { nom: "Rameur" },
  muscu: { nom: "Muscu" }, padel: { nom: "Padel" }, mobilite: { nom: "Mobilité, étirements" }, marche: { nom: "Marche" }, autre: { nom: "Autre" },
};

export function seanceRealisee(s: Pick<Seance, "statut">): boolean {
  return s.statut !== "pas-faite";
}
/** Une marche ou une petite activité enregistrée par Whoop : ce n'est pas une séance */
export function estActivite(s: Seance): boolean {
  return s.source === "whoop" && !!s.whoop && activiteLegereWhoop(s.whoop.sport);
}
export function seancesDuJour(seances: Seance[], date: string): Seance[] {
  return seances.filter((s) => s.date === date && !estActivite(s));
}
export function activitesDuJour(seances: Seance[], date: string): Seance[] {
  return seances.filter((s) => s.date === date && estActivite(s));
}

/** Allure en secondes par km, à partir de la durée (min) et de la distance (km) */
export function allureDe(dureeMin: number | null | undefined, distanceKm: number | null | undefined): number | null {
  return dureeMin && distanceKm ? (dureeMin * 60) / distanceKm : null;
}
export function texteAllure(secParKm: number | null | undefined): string {
  if (!secParKm) return "";
  const m = Math.floor(secParKm / 60);
  const s = Math.round(secParKm % 60);
  return s === 60 ? `${m + 1}:00 / km` : `${m}:${String(s).padStart(2, "0")} / km`;
}
/** « 5:30 » ou « 5'30 » en secondes par km */
export function lireAllure(texte: string | null | undefined): number | null {
  const m = String(texte || "").trim().match(/^(\d{1,2})\s*[:'’h]\s*(\d{1,2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
/** « 25:30 » ou « 1:02:30 » en secondes */
export function lireDuree(texte: string | null | undefined): number | null {
  const m = String(texte || "").trim().match(/^(?:(\d{1,2})\s*[:h]\s*)?(\d{1,2})\s*[:'’]\s*(\d{1,2})$/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}
export function texteDuree(sec: number | null | undefined): string {
  if (!sec) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.round(sec % 60);
  const deux = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${deux(m)}:${deux(s)}` : `${m}:${deux(s)}`;
}

/** Force estimée sur une répétition (formule d'Epley) ; rir = répétitions gardées en réserve */
export function unRM(kg: number, reps: number, rir = 0): number {
  return kg * (1 + (reps + rir) / 30);
}
