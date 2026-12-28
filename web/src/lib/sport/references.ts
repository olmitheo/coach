import type { DonneesSport, Profil, ReferencesSport, Seance } from "@/lib/types";
import { adaptation, type Adaptation } from "./adaptation";
import { allureDe, seanceRealisee, unRM } from "./bases";
import { lieuxDisponibles } from "./exercices";
import { modeMuscu } from "./preferences";

// Les références : allures de course et charges de muscu. Elles viennent du profil, de la séance test,
// et se mettent à jour avec ce qui est noté dans les séances. La donnée la plus récente compte.

/** Les exercices principaux qu'on peut renseigner dans le profil */
export const EXERCICES_REFERENCE = ["developpe-couche", "squat-barre", "rowing-haltere", "tirage-vertical", "developpe-militaire", "sdt-roumain"];
/** Ceux que la séance test mesure en salle */
const TEST_MUSCU = {
  debutant: ["chest-press", "presse", "rowing-machine", "leg-curl"],
  autre: ["developpe-couche", "squat-barre", "rowing-haltere", "sdt-roumain"],
};

export type Allures = { facile: number; seuil: number; fractionne: number };
/** Les trois allures à partir de l'allure sur 5 km (secondes par km) */
export function alluresDepuis5km(p5: number, facile?: number | null): Allures {
  return { facile: facile || p5 * 1.25, seuil: p5 * 1.05, fractionne: p5 * 0.98 };
}

export type References = {
  allures: Allures | null;
  /** Force estimée sur une répétition, par exercice */
  e1rm: Record<string, number>;
  datesE1rm: Record<string, string>;
  testFait: boolean;
  dernierTest: string | null;
  apprentissageFait: boolean;
  chargesTrouvees: boolean;
  ajustements?: Adaptation["course"];
};

/** Les références, avec l'adaptation : les allures s'ajustent selon les ressentis */
export function referenceSport(d: DonneesSport, adapt = adaptation(d)): References {
  const ref = referenceSportBrute(d);
  if (!ref.allures) return ref;
  const a = adapt.course;
  return {
    ...ref, ajustements: a,
    allures: { facile: ref.allures.facile + a.facile, seuil: ref.allures.seuil + a.fractionne, fractionne: ref.allures.fractionne + a.fractionne },
  };
}

type SeanceTest = Seance & { resultats: NonNullable<Seance["resultats"]> };

export function referenceSportBrute(d: Pick<DonneesSport, "profil" | "seances">): References {
  const refs: ReferencesSport = d.profil.sportReglages?.references || {};
  const c = refs.course || {};
  const tests = d.seances.filter((s): s is SeanceTest => s.type === "test" && !!s.resultats && seanceRealisee(s))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Course : l'allure sur 5 km la plus récente. Le 10 km est couru environ 4 % plus lentement.
  const candidats: { date: string; p5: number }[] = [];
  if (c.temps5) candidats.push({ date: c.date5 || "", p5: c.temps5 / 5 });
  else if (c.temps10) candidats.push({ date: c.date10 || "", p5: c.temps10 / 10 / 1.0425 });
  tests.forEach((t) => {
    const allure = allureDe(20, t.resultats.distance);
    if (allure) candidats.push({ date: t.date, p5: allure / 1.05 });
  });
  candidats.sort((a, b) => a.date.localeCompare(b.date));
  let p5 = candidats.length ? candidats[candidats.length - 1].p5 : null;
  if (!p5 && c.facile) p5 = c.facile / 1.25; // seulement l'allure facile : on en déduit le reste

  // Muscu : la force estimée la plus récente pour chaque exercice
  const e1rm: Record<string, number> = {};
  const dates: Record<string, string> = {};
  const prendre = (id: string, valeur: number, date: string) => {
    if (!(id in dates) || date >= dates[id]) { e1rm[id] = valeur; dates[id] = date; }
  };
  // Au test, la charge est soulevée 8 fois avec 2 répétitions en réserve
  tests.forEach((t) => Object.entries(t.resultats.charges || {}).forEach(([id, kg]) => { if (kg) prendre(id, unRM(kg, 8, 2), t.date); }));
  Object.entries(refs.muscu || {}).forEach(([id, m]) => {
    if (m?.rm) prendre(id, m.rm, m.date || "");
    else if (m?.kg && m.reps) prendre(id, unRM(m.kg, m.reps, m.rir || 0), m.date || "");
  });

  return {
    allures: p5 ? alluresDepuis5km(p5, c.facile) : null, e1rm, datesE1rm: dates,
    testFait: tests.length > 0,
    dernierTest: tests.length ? tests[tests.length - 1].date : null,
    apprentissageFait: tests.some((t) => t.variante === "apprentissage" || t.resultats.chargesApprentissage),
    chargesTrouvees: Object.keys(e1rm).length > 0,
  };
}

export type BesoinTest = { variante: "apprentissage" | "charges" | "complet"; footing: boolean; exercices: string[] };

/** Ce que la séance test doit mesurer (null : pas de séance test). semaine : 0 pour la première. */
export function besoinTest(d: DonneesSport, semaine: number, adapt = adaptation(d)): BesoinTest | null {
  const r = d.profil.sportReglages;
  if (!r) return null;
  const ref = referenceSport(d, adapt);
  const salle = lieuxDisponibles(d.profil).includes("salle") && modeMuscu(d.profil) === "salle";
  const course = !ref.allures;
  const debutant = r.niveauMuscu === "debutant";
  let besoin: BesoinTest | null = null;
  if (debutant && !ref.chargesTrouvees) {
    // Débutant : d'abord apprendre les mouvements avec des charges légères, les vraies charges en semaine 3
    if (!ref.testFait) besoin = { variante: "apprentissage", footing: course, exercices: salle ? TEST_MUSCU.debutant : [] };
    else if (ref.apprentissageFait && semaine >= 2 && salle) besoin = { variante: "charges", footing: false, exercices: TEST_MUSCU.debutant };
  } else {
    const muscu = (salle ? TEST_MUSCU[debutant ? "debutant" : "autre"] : []).filter((id) => !ref.e1rm[id]);
    // Une séance test déjà faite depuis la dernière modification des références : on ne la redemande pas
    const dejaFaite = ref.dernierTest && ref.dernierTest >= (r.referencesDate || "");
    if ((course || muscu.length) && !dejaFaite) besoin = { variante: "complet", footing: course, exercices: muscu };
  }
  return besoin && (besoin.footing || besoin.exercices.length) ? besoin : null;
}

/** Le profil, avec les références mises à jour par une séance déjà ajoutée à d.seances */
export function majReferencesDepuis(d: DonneesSport, seance: Seance): Profil {
  const r = d.profil.sportReglages;
  if (!r || !seanceRealisee(seance)) return d.profil;
  const course = { ...r.references?.course };
  const muscu = { ...r.references?.muscu };
  // Un footing noté avec son allure : l'allure facile s'ajuste doucement
  // (on ignore une allure très différente : course rapide, marche…)
  if (seance.type === "footing" && seance.allure && (seance.duree || 0) >= 20) {
    const ancienne = course.facile || referenceSport(d).allures?.facile;
    if (!ancienne) course.facile = Math.round(seance.allure);
    else if (Math.abs(seance.allure - ancienne) / ancienne < 0.15) course.facile = Math.round(ancienne * 0.7 + seance.allure * 0.3);
  }
  // Des charges notées : elles deviennent la référence (séries faites avec 2 répétitions en réserve)
  Object.entries(seance.charges || {}).forEach(([id, ch]) => {
    if (ch?.kg && ch.reps) muscu[id] = { kg: ch.kg, reps: ch.reps, rir: 2, date: seance.date, source: "seance" };
  });
  return { ...d.profil, sportReglages: { ...r, references: { ...r.references, course, muscu } } };
}
