import type { Donnees, Evenement, Parcours, Pesee, Profil } from "@/lib/types";
import { calculerPlan } from "./calories";
import { ajouterJours, ecartEnJours } from "./dates";
import { clePourParcours, enPause, finPhase, parcoursActif } from "./etapes";
import { fmt } from "./nombres";
import { poidsActuel, poidsMoyen7j, poidsViseAtteint } from "./poids";

// Tenir sur la durée (perte de poids) : des phases de 6 à 8 semaines, un palier de poids par phase,
// 1 ou 2 semaines de maintien proposées entre deux phases, un mode pause suivi d'une reprise.
// Un palier est atteint quand le POIDS MOYEN SUR 7 JOURS passe dessous, jamais une seule pesée.

const SEMAINES_PHASE_MIN = 6;
const SEMAINES_PHASE_MAX = 8;
const JOURS_REPRISE = 7;
export const MOTIFS_PAUSE: Record<string, string> = { vacances: "Vacances", maladie: "Maladie", examens: "Examens", autre: "Autre" };

const auDixieme = (kg: number) => Math.round(kg * 10) / 10;

/**
 * Le profil après un changement. reorganisations : les profils avec lesquels refaire
 * la semaine de sport, dans l'ordre (vide si elle ne bouge pas).
 */
export type Suite = { profil: Profil; reorganisations: Profil[] };

export function creerParcours(p: Profil, pesees: Pesee[], aujourdhui: string): Parcours | null {
  const depart = poidsActuel(p, pesees, aujourdhui).kg;
  const poidsVise = p.poidsVise ?? 0;
  const perte = depart - poidsVise;
  if (perte <= 0) return null;
  const plan = calculerPlan({ ...p, pause: null, parcours: null }, depart, aujourdhui);
  const semainesTotal = plan.semaines || Math.ceil(perte / 0.5);
  const nbPhases = Math.max(1, Math.round(semainesTotal / 7));
  const semaines = Math.max(SEMAINES_PHASE_MIN, Math.min(SEMAINES_PHASE_MAX, Math.round(semainesTotal / nbPhases)));
  return {
    cle: clePourParcours(p), debut: aujourdhui, poidsDepart: auDixieme(depart),
    paliers: Array.from({ length: nbPhases }, (_, i) => (i === nbPhases - 1 ? poidsVise : auDixieme(depart - (perte * (i + 1)) / nbPhases))),
    phase: { numero: 1, debut: aujourdhui, semaines, poidsDebut: auDixieme(depart) },
    palierAtteint: 0, maintien: null, proposition: null, felicitation: null, atteint: null,
  };
}

/** Une nouvelle phase commence : les semaines qui viennent se refont avec son style */
export function nouvellePhase(p: Profil & { parcours: Parcours }, pesees: Pesee[], debut: string, aujourdhui: string): Suite {
  const pc = p.parcours;
  const profil: Profil = {
    ...p,
    parcours: {
      ...pc,
      phase: { numero: pc.phase.numero + 1, debut, semaines: pc.phase.semaines, poidsDebut: auDixieme(poidsActuel(p, pesees, aujourdhui).kg) },
      maintien: null, proposition: null, nouvellePhaseVue: false,
    },
  };
  return { profil, reorganisations: [profil] };
}

export function commencerPause(p: Profil, motif: string, fin: string | null, aujourdhui: string): Suite {
  const profil: Profil = { ...p, pause: { debut: aujourdhui, fin: fin || null, motif }, reprise: undefined };
  return { profil, reorganisations: [profil] };
}

/** La pause se termine : la phase en cours est prolongée d'autant, puis une semaine de reprise */
export function terminerPause(p: Profil, dernierJour: string): Suite {
  const pause = p.pause;
  if (!pause) return { profil: p, reorganisations: [] };
  const jours = Math.max(0, ecartEnJours(pause.debut, dernierJour) + 1);
  const debutReprise = ajouterJours(dernierJour, 1);
  const profil: Profil = {
    ...p,
    pausesPassees: (p.pausesPassees || []).concat([{ debut: pause.debut, fin: dernierJour, motif: pause.motif }]).slice(-10),
    pause: undefined,
    reprise: { debut: debutReprise, fin: ajouterJours(debutReprise, JOURS_REPRISE - 1) },
  };
  if (parcoursActif(p) && !p.parcours.maintien) {
    const phase = p.parcours.phase;
    profil.parcours = { ...p.parcours, phase: { ...phase, prolongation: (phase.prolongation || 0) + jours } };
  }
  return { profil, reorganisations: [profil] };
}

export function reprendreMaintenant(p: Profil, aujourdhui: string): Suite {
  return terminerPause(p, ajouterJours(aujourdhui, -1));
}

/** 1 ou 2 semaines de maintien acceptées à la fin d'une phase */
export function commencerMaintien(p: Profil & { parcours: Parcours }, semaines: 1 | 2, aujourdhui: string): Suite {
  const maintien = { debut: aujourdhui, fin: ajouterJours(aujourdhui, semaines * 7 - 1), semaines };
  const profil: Profil = { ...p, parcours: { ...p.parcours, maintien, proposition: null } };
  return { profil, reorganisations: [profil] };
}

/** L'objectif de poids atteint, dont la suite n'est pas encore choisie */
export function objectifAtteintEnCours(p: Profil, pesees: Pesee[], aujourdhui: string): { date: string; poids: number } | null {
  if (parcoursActif(p) && p.parcours.atteint) return p.parcours.atteint;
  const { kg } = poidsActuel(p, pesees, aujourdhui);
  return poidsViseAtteint(p, kg) ? { date: aujourdhui, poids: auDixieme(kg) } : null;
}

/** « Rester à ce poids », une fois l'objectif atteint */
export function resterACePoids(p: Profil, pesees: Pesee[], aujourdhui: string): Suite {
  const profil: Profil = { ...p, objectif: "maintien" };
  if (p.parcours?.atteint) profil.parcours = { ...p.parcours, atteint: { ...p.parcours.atteint, choix: "maintien" } };
  const atteint = objectifAtteintEnCours({ ...profil, objectif: p.objectif }, pesees, aujourdhui);
  // (l'ancienne appli notait le choix après avoir lu l'objectif atteint, sur le même objet)
  if (atteint) profil.objectifAtteint = { ...atteint, ancien: p.poidsVise };
  return { profil, reorganisations: [profil] };
}

/** Chaque jour, à l'ouverture : fait avancer le parcours */
export function majParcours(d: Pick<Donnees, "profil" | "pesees">, aujourdhui: string): Suite & { change: boolean; evenements: Evenement[] } {
  const { pesees } = d;
  const reorganisations: Profil[] = [];
  const evenements: Evenement[] = [];
  let p = d.profil;
  let change = false;
  const appliquer = (suite: Suite) => {
    p = suite.profil;
    reorganisations.push(...suite.reorganisations);
    change = true;
  };
  const fin = () => ({ profil: p, reorganisations, change, evenements });

  // 1. La pause se termine (date de fin passée) : semaine de reprise plus légère
  if (p.pause?.fin && p.pause.fin < aujourdhui) appliquer(terminerPause(p, p.pause.fin));
  if (p.reprise && p.reprise.fin < aujourdhui) appliquer({ profil: { ...p, reprise: undefined }, reorganisations: [] });

  // 2. Le parcours n'existe que pour une perte de poids avec un poids visé
  if (p.objectif !== "perte" || !p.poidsVise) {
    if (p.parcours) appliquer({ profil: { ...p, parcours: undefined }, reorganisations: [] });
    return fin();
  }
  if (!p.parcours || p.parcours.cle !== clePourParcours(p)) {
    const nouveau = p.poidsVise < poidsActuel(p, pesees, aujourdhui).kg ? creerParcours(p, pesees, aujourdhui) : null;
    if (nouveau || p.parcours) appliquer({ profil: { ...p, parcours: nouveau || undefined }, reorganisations: [] });
    if (!nouveau) return fin();
  }
  if (enPause(p, aujourdhui)) return fin(); // en pause : le parcours attend

  let pc = p.parcours as Parcours;
  const noter = (nouveau: Partial<Parcours>) => {
    pc = { ...pc, ...nouveau };
    appliquer({ profil: { ...p, parcours: pc }, reorganisations: [] });
  };

  // 3. Les paliers et l'objectif : d'après le poids moyen sur 7 jours
  const moyenne = poidsMoyen7j(pesees, aujourdhui);
  if (moyenne !== null) {
    const poids = auDixieme(moyenne);
    let atteints = pc.palierAtteint;
    while (atteints < pc.paliers.length && moyenne <= pc.paliers[atteints] + 0.001) atteints += 1;
    if (atteints > pc.palierAtteint) {
      if (atteints < pc.paliers.length) {
        noter({ palierAtteint: atteints, felicitation: { palier: atteints, date: aujourdhui, poids } });
        evenements.push({
          cle: `palier-${pc.debut}-${atteints}`, titre: `Palier ${atteints} atteint !`,
          texte: `Ton poids moyen sur 7 jours est passé à ${fmt(poids, 1)} kg. Bravo !`, lien: "#aujourdhui",
        });
      } else noter({ palierAtteint: atteints });
    }
    if (!pc.atteint && moyenne <= p.poidsVise + 0.001) {
      noter({ atteint: { date: aujourdhui, poids }, felicitation: null });
      evenements.push({
        cle: `objectif-${pc.debut}`, titre: "Objectif atteint !",
        texte: `Ton poids moyen sur 7 jours est à ${fmt(poids, 1)} kg. Bravo, ouvre l’appli pour choisir la suite.`, lien: "#aujourdhui",
      });
    }
  }

  // 4. Fin de la semaine (ou des 2 semaines) de maintien : une nouvelle phase commence
  if (pc.maintien && pc.maintien.fin < aujourdhui) {
    appliquer(nouvellePhase({ ...p, parcours: pc }, pesees, ajouterJours(pc.maintien.fin, 1), aujourdhui));
    pc = p.parcours as Parcours;
  }
  // 5. Fin de phase : on propose une pause de maintien (une seule fois)
  if (!pc.maintien && !pc.proposition && !pc.atteint && aujourdhui >= finPhase(pc.phase)) noter({ proposition: { date: aujourdhui } });
  return fin();
}

/** Le chemin parcouru dans le palier en cours, d'après le poids moyen sur 7 jours */
export function chiffresPalier(p: Profil & { parcours: Parcours }, pesees: Pesee[], aujourdhui: string) {
  const pc = p.parcours;
  const numero = Math.min(pc.palierAtteint + 1, pc.paliers.length);
  const depart = numero > 1 ? pc.paliers[numero - 2] : pc.poidsDepart; // le palier précédent, ou le départ
  const cible = pc.paliers[numero - 1];
  const actuel = poidsActuel(p, pesees, aujourdhui).kg;
  return {
    numero, cible,
    perdu: Math.max(0, depart - actuel),
    reste: Math.max(0, actuel - cible),
    pourcent: depart > cible ? Math.max(0, Math.min(100, Math.round(((depart - actuel) / (depart - cible)) * 100))) : 0,
  };
}

/** « Phase 2, semaine 3 sur 7 » */
export function semaineDePhase(pc: Parcours, aujourdhui: string): number {
  return Math.min(pc.phase.semaines, Math.floor(Math.max(0, ecartEnJours(pc.phase.debut, aujourdhui)) / 7) + 1);
}
