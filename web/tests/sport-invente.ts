import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { hautFourchette } from "@/lib/sport/adaptation";
import { EXERCICES_LISTE } from "@/lib/sport/exercices";
import { TYPES_PREF } from "@/lib/sport/preferences";
import { EXERCICES_REFERENCE } from "@/lib/sport/references";
import { seanceCardio } from "@/lib/sport/seances";
import { planifierSemaine } from "@/lib/sport/semaine";
import type { DonneesSport, LieuId, LigneWhoop, Profil, ReglagesSport, Seance, SeancePrevue, TypePref } from "@/lib/types";
import type { Moment } from "./ancien-moteur";
import { De, inventerMoment, inventerProfil } from "./profils-inventes";

const RESSENTIS = ["facile", "correct", "difficile", null] as const;
const ZONES = ["genou", "dos", "epaule", "cheville", "hanche", "coude", "autre"];
const SPORTS = ["padel", "running", "walking", "weightlifting_msk", "activity", "cycling", "rowing", "yoga", "boxing"];

function inventerReglages(de: De, aujourdhui: string): ReglagesSport {
  const lieux = de.parmi<LieuId[]>([["salle", "dehors"], ["salle"], ["maison"], ["dehors"], ["salle", "maison", "dehors"], ["maison", "dehors"]]);
  const r: ReglagesSport = {
    seances: de.entier(1, 7), lieux,
    niveauMuscu: de.parmi(["debutant", "pratique", "habitue"] as const),
    niveauCourse: de.parmi(["debutant", "pratique", "habitue"] as const),
    exclus: de.chance(0.3) ? Array.from({ length: de.entier(1, 12) }, () => de.parmi(EXERCICES_LISTE).id) : [],
    debut: ajouterJours(aujourdhui, -de.entier(0, 150)),
    references: { course: {}, muscu: {} },
  };
  const course = r.references?.course ?? {};
  if (de.chance(0.4)) Object.assign(course, { temps5: de.entier(1100, 2200), date5: ajouterJours(aujourdhui, -de.entier(0, 90)) });
  if (de.chance(0.3)) Object.assign(course, { temps10: de.entier(2400, 4500), date10: ajouterJours(aujourdhui, -de.entier(0, 90)) });
  if (de.chance(0.4)) course.facile = de.entier(260, 480);
  EXERCICES_REFERENCE.forEach((id) => {
    if (!de.chance(0.4) || !r.references?.muscu) return;
    r.references.muscu[id] = de.chance(0.2)
      ? { rm: de.entier(20, 160), date: ajouterJours(aujourdhui, -de.entier(0, 90)) }
      : { kg: de.decimal(6, 120), reps: de.entier(3, 15), rir: de.entier(0, 2), date: ajouterJours(aujourdhui, -de.entier(0, 90)), source: "profil" };
  });
  if (de.chance(0.5)) r.referencesDate = ajouterJours(aujourdhui, -de.entier(0, 60));
  if (de.chance(0.2)) r.propositionVue = { muscu: ajouterJours(aujourdhui, -de.entier(5, 25)) };
  return r;
}

/** Ce qui a été fait ce jour-là, d'après la séance prévue */
function inventerRealise(de: De, id: string, date: string, prevu: SeancePrevue | undefined, humeur: number): Seance | null {
  const statut = de.parmi(["fait", "fait", "fait", "fait", "autre", "ajoutee", "pas-faite"] as const);
  const ressenti = humeur < 0 && de.chance(0.8) ? "difficile" : de.chance(humeur) ? "facile" : de.parmi(RESSENTIS);
  const s: Seance = { id, date, statut, type: de.parmi(["footing", "fractionne", "velo", "rameur", "muscu", "padel", "mobilite", "marche", "autre"]), ressenti };
  if (!prevu || prevu.type === "repos") { if (statut === "fait" || statut === "pas-faite") return null; }
  else if (statut === "fait" || statut === "pas-faite") {
    s.planId = prevu.id;
    s.type = prevu.type === "cardio" ? ({ fractionne: "fractionne", velo: "velo", rameur: "rameur" } as Record<string, string>)[prevu.sorte ?? ""] ?? "footing" : prevu.type;
    if (prevu.type === "muscu") { s.zone = prevu.focus; s.focus = prevu.focus; }
    if (prevu.sorte) s.sorte = prevu.sorte;
    if (prevu.type === "test") {
      s.variante = prevu.variante;
      const charges = Object.fromEntries((prevu.exercices || []).map((e) => [e.id, de.entier(10, 100)]));
      s.resultats = { ...(prevu.footing ? { distance: de.decimal(2, 5) } : {}), ...(prevu.variante === "apprentissage" ? { chargesApprentissage: charges } : { charges }) };
    }
    if (prevu.type === "muscu" && statut === "fait" && de.chance(0.8)) {
      const reussite = de.chance(humeur > 0 ? humeur : 0.6);
      s.series = Object.fromEntries((prevu.exercices || []).map((e) => [e.id, Array.from({ length: e.series ?? 3 }, () => ({
        kg: prevu.mode === "poids" || de.chance(0.1) ? null : de.entier(2, 24) * 2.5,
        reps: reussite ? (hautFourchette(e.reps) ?? 1) : de.entier(3, 14), fait: reussite || de.chance(0.8),
      }))]));
    }
  } else if (s.type === "muscu") s.zone = de.parmi(["haut", "bas", "complet"] as const);
  if (["footing", "fractionne"].includes(s.type)) {
    s.duree = de.entier(15, 70);
    if (de.chance(0.7)) { s.distance = de.decimal(3, 14); if (de.chance(0.7)) s.allure = Math.round((s.duree * 60) / s.distance); }
    if (s.type === "fractionne" && de.chance(0.5)) s.repsTenues = de.chance(0.6);
  }
  if (de.chance(0.06)) s.douleur = { zone: de.parmi(ZONES), ...(de.chance(0.3) ? { levee: ajouterJours(date, de.entier(1, 4)) } : {}) };
  if (de.chance(0.1)) { s.source = "whoop"; s.whoop = { id: `w-${id}`, sport: de.parmi(SPORTS) }; }
  return s;
}

/** 2 000 sportifs à Paris, 700 dans chacun des deux autres fuseaux : la comparaison reste sous la minute */
export const NOMBRE_SPORTIFS = process.env.TZ === "Europe/Paris" ? 2000 : 700;

/** Un sportif inventé : réglages, tournois, semaines passées construites et séances notées */
export function inventerSportif(graine: number): { moment: Moment; donnees: DonneesSport } {
  const de = new De(graine);
  const moment = inventerMoment(de);
  const auj = moment.jour;
  const profil: Profil = { ...inventerProfil(de, auj), sportReglages: inventerReglages(de, auj) };
  if (de.chance(0.7)) profil.preferencesSport = Object.fromEntries((Object.keys(TYPES_PREF) as TypePref[]).map((c) => [c, de.parmi(["aime", "ok", "pasTrop"] as const)]));
  const tournois = Array.from({ length: de.parmi([0, 0, 1, 2, 4]) }, () => ajouterJours(auj, de.entier(-10, 14)));
  if (tournois.length && de.chance(0.3)) tournois.push(ajouterJours(tournois[0], 1)); // deux jours de suite
  if (de.chance(0.25)) {
    profil.modifsSport = Object.fromEntries(Array.from({ length: de.entier(1, 3) }, () => [ajouterJours(auj, de.entier(0, 8)), de.parmi<SeancePrevue>([
      { type: "repos", intensite: "repos", titre: "Repos", description: "Journée sans séance." },
      seanceCardio("fractionne", profil.sportReglages as ReglagesSport, 0), seanceCardio("footing", profil.sportReglages as ReglagesSport, 0),
      { type: "muscu", focus: "complet", intensite: "intense", titre: "Muscu choisie", duree: 40, exercices: [{ id: "squat-barre", series: 3, reps: "8–10", repos: 150 }] },
    ])]));
  }
  const d: DonneesSport = { profil, seances: [], tournois, plansSport: {}, depart: de.chance(0.2) ? { date: ajouterJours(auj, -de.entier(0, 20)) } : null };
  const lundi = lundiDe(auj);
  const semaines = de.parmi([0, 1, 4, 10]);
  const assiduite = de.parmi([0.3, 0.7, 1]);
  // 0,9 : presque tout est facile ; -1 : presque tout est dur
  const humeur = de.parmi([0, 0, 0.9, -1]);
  for (let k = semaines; k >= 0; k -= 1) {
    const l = ajouterJours(lundi, -7 * k);
    if (k === 0 && de.chance(0.3)) break; // semaine en cours pas encore construite
    d.plansSport = planifierSemaine(d, l, l);
    if (de.chance(0.1)) d.plansSport[l].version = 10;
    for (let i = 0; i < 7; i += 1) {
      const date = ajouterJours(l, i);
      if (date > auj || !de.chance(date === auj ? 0.4 : assiduite)) continue;
      const s = inventerRealise(de, `s${k}-${i}`, date, d.plansSport[l].jours[date], humeur);
      if (s) d.seances.push(s);
      if (de.chance(0.08)) { const plus = inventerRealise(de, `p${k}-${i}`, date, undefined, humeur); if (plus) d.seances.push(plus); }
    }
  }
  if (semaines && de.chance(0.3)) d.plansSport = planifierSemaine(d, auj, ajouterJours(lundi, 7)); // la semaine suivante déjà vue
  return { moment, donnees: d };
}

/** Des lignes Whoop pour ce sportif, dont certaines déjà importées ou au même jour qu'une séance notée */
export function inventerLignesWhoop(graine: number, d: DonneesSport, aujourdhui: string): LigneWhoop[] {
  const de = new De(graine + 50_000);
  const lignes: LigneWhoop[] = [];
  const base = de.entier(1800, 3200);
  const manque = de.parmi([0, 0.2, 0.6]);
  for (let i = 20; i >= -1; i -= 1) {
    const jour = ajouterJours(aujourdhui, -i);
    if (!de.chance(manque)) lignes.push({ type: "cycle", whoop_id: `c${i}`, jour, donnees: { etat: de.chance(0.95) ? "SCORED" : "PENDING_SCORE", kcal: de.chance(0.05) ? 500 : base + de.entier(-300, 300), debut: `${jour}T06:00:00.000Z`, fin: i > 0 ? `${jour}T22:00:00.000Z` : null, effort: de.decimal(2, 20) } });
    if (de.chance(0.9)) lignes.push({ type: "recuperation", whoop_id: `r${i}`, jour, donnees: { etat: "SCORED", score: de.entier(5, 99), calibrage: de.chance(0.05) } });
    for (let n = de.parmi([1, 1, 2]); n > 0; n -= 1) lignes.push({ type: "sommeil", whoop_id: `n${i}-${n}`, jour, donnees: { etat: "SCORED", minutes: de.entier(20, 540), performance: de.entier(30, 100), sieste: n === 2 && de.chance(0.5) } });
    if (de.chance(0.45)) {
      const minutes = de.entier(5, 110);
      lignes.push({ type: "seance", whoop_id: `w${i}`, jour, donnees: { sport: de.parmi(SPORTS), minutes, kcal: de.entier(50, 900), effort: de.decimal(3, 20), fcMoy: de.entier(90, 160), fcMax: de.entier(130, 195), distance: de.chance(0.5) ? minutes * de.entier(120, 240) : null } });
    }
  }
  // Déjà importées : les chiffres ont pu changer depuis
  d.seances.filter((s) => s.whoop).slice(-6).forEach((s) => {
    lignes.push({ type: "seance", whoop_id: s.whoop?.id, jour: s.date, donnees: { sport: s.whoop?.sport, minutes: 45, kcal: 300, effort: 9 } });
  });
  return lignes;
}
