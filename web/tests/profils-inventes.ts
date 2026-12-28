import { ALIMENTS_LISTE } from "@/lib/aliments/catalogue";
import { ajouterJours } from "@/lib/calculs/dates";
import { LISTE_SPORTS, OBJECTIFS } from "@/lib/calculs/reglages";
import { REPAS } from "@/lib/calculs/repas";
import type { Aliment, Donnees, Journal, ObjectifId, Parcours, Profil } from "@/lib/types";
import type { Moment } from "./ancien-moteur";

// Des personnes entièrement inventées, toujours les mêmes pour une même graine.

export class De {
  constructor(private g: number) {}
  /** Entre 0 et 1 (mulberry32) */
  tirer(): number {
    this.g = (this.g + 0x6d2b79f5) | 0;
    let t = Math.imul(this.g ^ (this.g >>> 15), 1 | this.g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  chance(p: number): boolean { return this.tirer() < p; }
  entier(min: number, max: number): number { return min + Math.floor(this.tirer() * (max - min + 1)); }
  decimal(min: number, max: number): number { return Math.round((min + this.tirer() * (max - min)) * 10) / 10; }
  parmi<T>(liste: readonly T[]): T { return liste[Math.floor(this.tirer() * liste.length)]; }
}

// Des jours où un calcul de date se trompe facilement
const JOURS_PIEGES = [
  "2026-03-29", "2026-03-30", "2026-10-25", "2026-10-26", // heure d'été et d'hiver à Paris
  "2026-03-08", "2026-11-01", // à New York
  "2028-02-29", "2028-03-01", "2027-02-28", "2026-12-31", "2027-01-01", "2027-01-03", "2026-12-27",
];

export function inventerMoment(de: De): Moment {
  const jour = de.chance(0.3) ? de.parmi(JOURS_PIEGES) : ajouterJours("2026-01-01", de.entier(0, 1100));
  return { jour, heure: de.entier(0, 23) };
}

export const ALIMENTS_INVENTES: Aliment[] = [
  { id: "uperso1", nom: "Barre maison", kcal: 410, p: 22.5, g: 40, l: 16 },
  { id: "uperso2", nom: "Boisson inventée", kcal: 45, p: 0, g: 11, l: 0, boisson: 1, unites: [{ cle: "portion", un: "canette", plusieurs: "canettes", g: 330 }] },
  { id: "uperso3", nom: "Aliment retiré", kcal: 200, p: 5, g: 20, l: 10, supprime: true },
];

function inventerJournal(de: De, aujourdhui: string, jours: number): Journal {
  const journal: Journal = {};
  const assiduite = de.parmi([0.3, 0.7, 0.75, 0.95, 1]);
  for (let i = 0; i < jours; i += 1) {
    if (!de.chance(assiduite)) continue;
    const jour = ajouterJours(aujourdhui, -i);
    journal[jour] = {};
    REPAS.forEach((r) => {
      if (!de.chance(0.8)) return;
      journal[jour][r.id] = Array.from({ length: de.entier(1, 4) }, (_, k) => {
        const alimentId = de.chance(0.05) ? de.parmi(["inconnu", "a01", "r03", "uperso1", "uperso3"]) : de.parmi(ALIMENTS_LISTE).id;
        const prevu = de.chance(0.3) ? de.entier(10, 300) : null;
        return { id: `${jour}-${r.id}-${k}`, alimentId, mange: de.chance(0.05) ? null : de.entier(5, 400), prevu };
      });
    });
  }
  return journal;
}

function inventerParcours(de: De, p: Profil, aujourdhui: string): Parcours {
  const debut = ajouterJours(aujourdhui, -de.entier(0, 70));
  const vise = p.poidsVise ?? p.poids;
  const nb = de.entier(1, 4);
  const paliers = Array.from({ length: nb }, (_, i) => Math.round((p.poids - ((p.poids - vise) * (i + 1)) / nb) * 10) / 10);
  const debutMaintien = ajouterJours(aujourdhui, -de.entier(0, 20));
  return {
    cle: de.chance(0.9) ? `${p.objectif}|${p.poidsVise}` : "perte|1", debut, poidsDepart: p.poids, paliers,
    phase: { numero: de.entier(1, 5), debut, semaines: de.entier(6, 8), poidsDebut: p.poids, ...(de.chance(0.2) ? { prolongation: de.entier(1, 20) } : {}) },
    palierAtteint: de.entier(0, nb),
    maintien: de.chance(0.25) ? { debut: debutMaintien, fin: ajouterJours(debutMaintien, de.parmi([6, 13])) } : null,
    proposition: de.chance(0.2) ? { date: aujourdhui } : null,
    felicitation: null,
    atteint: de.chance(0.1) ? { date: aujourdhui, poids: vise } : null,
  };
}

export function inventerProfil(de: De, aujourdhui: string): Profil {
  const objectif = de.chance(0.45) ? "perte" : (de.parmi(Object.keys(OBJECTIFS)) as ObjectifId);
  const poids = de.chance(0.1) ? de.decimal(35, 50) : de.decimal(50, 140);
  const sport = de.parmi(["0", "1-2", "3-4", "5+"] as const);
  const sportNom = sport === "0" ? undefined : de.chance(0.3) ? "Autre" : de.parmi(LISTE_SPORTS);
  const p: Profil = {
    sexe: de.parmi(["homme", "femme"] as const),
    age: de.chance(0.2) ? de.entier(15, 18) : de.entier(18, 90),
    taille: de.entier(140, 205), poids, objectif,
    rythme: de.parmi(["tranquille", "normal", "rapide"] as const),
    travail: de.parmi(["assis", "debout", "physique"] as const),
    sport, jours: [],
  };
  if (sportNom) p.sportNom = sportNom;
  if (sportNom === "Autre") Object.assign(p, { sportAutre: "Sport inventé", intensite: de.parmi(["legere", "moderee", "intense", null] as const) });
  if (OBJECTIFS[objectif].poids && de.chance(0.95)) p.poidsVise = Math.max(35, de.decimal(poids * 0.7, poids * 1.15));
  if (de.chance(0.2)) p.depenseBracelet = de.entier(1200, 4500);
  if (de.chance(0.3)) {
    const depuis = ajouterJours(aujourdhui, -de.entier(0, 60));
    p.depenseWhoop = { kcal: de.entier(80, 420) * 10, jours: de.entier(7, 14), depuis };
    if (de.chance(0.8)) p.depenseWhoop.maj = ajouterJours(aujourdhui, -de.entier(0, 20));
    if (de.chance(0.6)) p.depenseWhoop.derniere = ajouterJours(aujourdhui, -de.entier(0, 20));
  }
  if (de.chance(0.2)) p.depenseAjustee = { kcal: de.entier(100, 400) * 10, date: ajouterJours(aujourdhui, -de.entier(0, 60)) };
  if (de.chance(0.15)) p.cibleChoisie = { kcal: de.entier(80, 400) * 10, date: aujourdhui };
  if (de.chance(0.6)) p.debut = { date: ajouterJours(aujourdhui, -de.entier(0, 200)), kg: de.decimal(poids - 5, poids + 15) };
  if (objectif === "perte" && p.poidsVise && de.chance(0.6)) p.parcours = inventerParcours(de, p, aujourdhui);
  if (de.chance(0.2)) {
    const debut = ajouterJours(aujourdhui, de.entier(-20, 3));
    p.pause = { debut, fin: de.chance(0.4) ? null : ajouterJours(debut, de.entier(0, 15)), motif: "vacances" };
  }
  if (de.chance(0.15)) {
    const debut = ajouterJours(aujourdhui, -de.entier(-3, 9));
    p.reprise = { debut, fin: ajouterJours(debut, 6) };
  }
  return p;
}

export type Personne = { graine: number; moment: Moment; donnees: Donnees };

export function inventerPersonne(graine: number): Personne {
  const de = new De(graine);
  const moment = inventerMoment(de);
  const profil = inventerProfil(de, moment.jour);
  const nbPesees = de.parmi([0, 1, 3, 20, 60]);
  const pente = de.decimal(-0.2, 0.1);
  const pesees = new Map<string, number>();
  for (let i = 0; i < nbPesees; i += 1) {
    const recul = de.entier(0, Math.max(10, nbPesees));
    pesees.set(ajouterJours(moment.jour, -recul), Math.round((profil.poids - pente * recul + de.tirer() - 0.5) * 10) / 10);
  }
  return {
    graine, moment,
    donnees: {
      profil,
      pesees: [...pesees].map(([date, kg]) => ({ date, kg })), // volontairement dans le désordre
      journal: inventerJournal(de, moment.jour, de.parmi([0, 5, 16, 30])),
      aliments: de.chance(0.5) ? structuredClone(ALIMENTS_INVENTES) : [],
      derniereProposition: de.chance(0.3) ? ajouterJours(moment.jour, -de.entier(0, 14)) : null,
    },
  };
}
