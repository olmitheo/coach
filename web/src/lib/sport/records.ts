import { fmt } from "@/lib/calculs/nombres";
import type { Seance } from "@/lib/types";
import { allureDe, seanceRealisee, texteAllure } from "./bases";
import { nomExercice } from "./exercices";

export const DISTANCES_RECORD = [{ km: 5, nom: "5 km" }, { km: 10, nom: "10 km" }, { km: 21.1, nom: "Semi-marathon" }];

export type Records = {
  muscu: Record<string, { kg: number; reps: number; date: string }>;
  course: Record<string, { allure: number; date: string; distance: number }>;
};

export function recordsDe(seances: Seance[]): Records {
  const muscu: Records["muscu"] = {};
  const course: Records["course"] = {};
  seances.filter(seanceRealisee).forEach((s) => {
    const sets: { id: string; kg: number; reps: number }[] = [];
    Object.entries(s.series || {}).forEach(([id, liste]) => liste.forEach((x) => { if (x.fait && x.kg && x.kg > 0) sets.push({ id, kg: x.kg, reps: Number(x.reps) || 0 }); }));
    if (!s.series) Object.entries(s.charges || {}).forEach(([id, c]) => sets.push({ id, kg: c.kg, reps: c.reps }));
    sets.forEach((x) => {
      const m = muscu[x.id];
      if (!m || x.kg > m.kg || (x.kg === m.kg && x.reps > m.reps)) muscu[x.id] = { kg: x.kg, reps: x.reps, date: s.date };
    });
    const allure = s.allure || allureDe(s.duree, s.distance);
    // Les courses continues (le fractionné, avec ses récupérations, ne compte pas)
    const distance = s.distance;
    if (s.type === "footing" && distance && allure) {
      DISTANCES_RECORD.forEach((d) => {
        if (distance < d.km * 0.99) return;
        if (!course[d.nom] || allure < course[d.nom].allure) course[d.nom] = { allure, date: s.date, distance };
      });
    }
  });
  return { muscu, course };
}

/** Les records battus par cette séance (seulement s'il y avait déjà un record à battre) */
export function nouveauxRecords(seances: Seance[], seance: Seance): string[] {
  const avant = recordsDe(seances.filter((s) => s.id !== seance.id));
  const apres = recordsDe([seance]);
  const liste: string[] = [];
  Object.entries(apres.muscu).forEach(([id, m]) => {
    const a = avant.muscu[id];
    if (a && m.kg > a.kg) liste.push(`${nomExercice(id)} : ${fmt(m.kg, m.kg % 1 ? 1 : 0)} kg × ${m.reps} (avant ${fmt(a.kg, a.kg % 1 ? 1 : 0)} kg)`);
  });
  Object.entries(apres.course).forEach(([nom, c]) => {
    const a = avant.course[nom];
    if (a && c.allure < a.allure) liste.push(`${nom} : ${texteAllure(c.allure)} (avant ${texteAllure(a.allure)})`);
  });
  return liste;
}
