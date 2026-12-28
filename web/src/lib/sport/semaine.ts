import { ajouterJours, ecartEnJours, jourSemaine, joursDeLaSemaine, lundiDe } from "@/lib/calculs/dates";
import { enMaintienPrevu, enPause, enReprise, numeroPhase } from "@/lib/calculs/etapes";
import type { DonneesSport, PlanSemaine, PlansSport, ReglagesSport, Seance, SeancePrevue } from "@/lib/types";
import { adaptation, semaineAAlleger } from "./adaptation";
import { seanceRealisee, seancesDuJour } from "./bases";
import { lieuxDisponibles } from "./exercices";
import { CHARGE_ELEMENT, chargeSeance, type Element, type ElementFait, elementsDe, estDure, type Placement, placerElements, PRIORITES_SPORT } from "./placement";
import { modeMuscu, NOTE_PREF, preferencesSport, sportDur, sportFacile } from "./preferences";
import { besoinTest } from "./references";
import { avecNouveauxRepos, seanceCardio, seanceLegere, seanceMuscu, seanceTest } from "./seances";

// La semaine de sport construite par l'appli. Le prévu : plansSport[lundi].jours[date].
// Le réel : seances. C'est toujours le réel qui compte.

export const VERSION_PLAN = 11; // à augmenter quand la façon de construire la semaine change

/** 0 pour la première semaine */
export function semaineDepuisDebut(r: ReglagesSport | undefined, lundi: string): number {
  const debut = r?.debut ? lundiDe(r.debut) : lundi;
  return Math.max(0, Math.floor(ecartEnJours(debut, lundi) / 7));
}

/**
 * Ce qui compte pour un jour : le réel s'il est noté, sinon le prévu (on suppose qu'il a été fait).
 * Aujourd'hui, une séance en plus (une marche…) ne remplace pas la séance prévue : elle reste à faire.
 */
function quiComptent(d: DonneesSport, date: string, aujourdhui: string): (Seance | SeancePrevue)[] {
  const notees = seancesDuJour(d.seances, date);
  const jour = d.plansSport[lundiDe(date)]?.jours[date];
  const prevu = jour ? [jour] : [];
  if (!notees.length) return prevu;
  const enAttente = date === aujourdhui && !notees.some((s) => s.statut !== "ajoutee");
  return [...notees.filter(seanceRealisee), ...(enAttente ? prevu : [])];
}
/** Une marche ou un peu de mobilité en plus ne prend pas la place d'une séance de la semaine */
function compteCommeSeance(s: Seance | SeancePrevue): boolean {
  return elementsDe(s).length > 0 && !("statut" in s && s.statut === "ajoutee" && ["marche", "mobilite", "autre"].includes(s.type));
}

/**
 * Construit (ou reconstruit) la semaine à partir du jour « depuis », et renvoie toutes les semaines.
 * Les jours d'avant ne changent pas : on tient compte de ce qui y a vraiment été fait.
 */
export function planifierSemaine(d0: DonneesSport, aujourdhui: string, lundi: string, depuis = lundi): PlansSport {
  const p = d0.profil;
  const r = p.sportReglages;
  if (!r) return d0.plansSport;
  const adapt = adaptation(d0); // avec la semaine telle qu'elle était avant
  const ancienPlan = d0.plansSport[lundi];
  const plan: PlanSemaine = { ...ancienPlan, jours: { ...ancienPlan?.jours } };
  const estTournoi = (date: string) => d0.tournois.includes(date);
  const seancesQuiComptent = (date: string) => quiComptent(d0, date, aujourdhui);
  const semaineJours = joursDeLaSemaine(lundi);
  const debut = depuis < lundi ? lundi : depuis;
  const semaine = semaineDepuisDebut(r, lundi);
  // Beaucoup de séances « dures » la semaine d'avant : une séance de moins cette semaine
  // Semaine plus légère : séances « dures » la semaine d'avant, reprise après une pause,
  // ou maintien entre deux phases (une séance de moins, muscu plus courte)
  // (une semaine compte si au moins 4 de ses jours sont dans la reprise ou le maintien)
  const allegee = semaineJours.filter((d) => enReprise(p, d)).length >= 4 ? 'reprise'
    : semaineJours.filter((d) => enMaintienPrevu(p, d)).length >= 4 ? 'maintien'
    : semaineAAlleger(d0.seances, lundi) ? 'dur' : null;
  const n = Math.max(1, Math.min(7, r.seances) - (allegee && r.seances > 2 ? 1 : 0));
  plan.allegee = allegee;
  const plusCourt = allegee === 'reprise' || allegee === 'maintien';
  const phase = numeroPhase(p);
  const objectif = PRIORITES_SPORT[p.objectif] ? p.objectif : 'autre';

  // 1. Ce qui est déjà fait cette semaine (avant « debut ») : le réel s'il est noté, sinon le prévu
  const faits: Record<ElementFait, number> = { test: 0, bas: 0, haut: 0, dur: 0, facile: 0, leger: 0, padel: 0, autre: 0 };
  let seancesFaites = 0;
  semaineJours.filter((d) => d < debut).forEach((d) => {
    const source = seancesQuiComptent(d).filter(compteCommeSeance);
    if (source.length) seancesFaites += 1;
    source.flatMap(elementsDe).forEach((e) => { faits[e] += 1; });
  });

  // 2. Les jours fixés : tournois, et séance légère le lendemain d'un tournoi
  const jours = semaineJours.filter((d) => d >= debut);
  const fixes: Placement = {};
  jours.forEach((d) => {
    if (enPause(p, d)) fixes[d] = 'pause'; // mode pause : pas de séance imposée
    else if (estTournoi(d)) fixes[d] = 'padel';
    else if (estTournoi(ajouterJours(d, -1))) fixes[d] = 'lendemain';
  });
  // Les séances posées avec le coach (décalées, allégées, changées) : gardées telles quelles
  const choisies: Record<string, SeancePrevue> = {};
  jours.forEach((d) => {
    const s = p.modifsSport?.[d];
    if (!s || fixes[d] === 'pause' || fixes[d] === 'padel') return;
    if (estTournoi(ajouterJours(d, 1)) && (estDure(chargeSeance(s)) || s.type === 'test')) return; // jamais d'intense la veille d'un tournoi
    choisies[d] = s;
    const e = elementsDe(s);
    fixes[d] = e.length > 1 ? 'complet' : e.length && e[0] !== 'autre' ? e[0] : 'repos';
    e.forEach((x) => { faits[x] += 1; });
    if (compteCommeSeance(s)) seancesFaites += 1;
  });
  const nbFixes = Object.values(fixes).filter((f) => f !== 'pause').length;
  const nbPause = Object.values(fixes).filter((f) => f === 'pause').length;
  const libres = jours.length - nbFixes - nbPause;
  const tournoisAVenir = Object.values(fixes).filter((f) => f === 'padel').length;
  const lendemains = Object.values(fixes).filter((f) => f === 'lendemain').length;
  // Tout le padel de la semaine : chaque tournoi (ou match noté) compte comme une séance intense
  const padels = faits.padel + tournoisAVenir;
  const legeresSemaine = lendemains + faits.leger;

  // 3. Les séances à placer
  // La séance légère du lendemain de tournoi ne prend pas la place d'une vraie séance.
  // On garde quand même un jour de repos dans la semaine (sauf si tu as choisi 7 séances).
  let aPlacer = Math.max(0, Math.min(libres, n - seancesFaites - tournoisAVenir));
  const joursOccupes = semaineJours.filter((d) => d < debut && seancesQuiComptent(d).some(compteCommeSeance)).length
    + Object.values(choisies).filter(compteCommeSeance).length;
  if (n < 7 && aPlacer > 0 && !nbPause && joursOccupes + tournoisAVenir + lendemains + aPlacer >= 7) aPlacer -= 1;
  const elements: Element[] = [];
  // Séance test : en premier, tant qu'elle n'est pas faite ; pour un débutant en muscu,
  // les vraies charges se cherchent à partir de la semaine 3.
  // (seulement pour ce qui manque dans les références)
  const besoin = faits.test ? null : besoinTest(d0, semaine, adapt);
  if (besoin && aPlacer > 0) elements.push('test');
  // Les préférences : plus de ce que tu aimes, le minimum utile de ce que tu aimes moins
  const pref = preferencesSport(p);
  const mode = modeMuscu(p, pref);
  const facile = sportFacile(p, pref);
  const dur = sportDur(p, pref);
  const note = {
    bas: NOTE_PREF[pref[mode]], haut: NOTE_PREF[pref[mode]],
    facile: NOTE_PREF[pref[facile]],
    dur: NOTE_PREF[pref[dur]]
  };
  // Séances légères pour alterner (une à partir de 6 séances, une de plus si tu aimes la mobilité),
  // sauf si un lendemain de tournoi en tient lieu
  const legeres = Math.max(0, (n >= 6 ? 1 : 0) + (pref.mobilite === 'aime' && n >= 5 ? 1 : 0) - legeresSemaine);
  const base = (PRIORITES_SPORT[objectif] ?? []).slice();
  // Ce que tu aimes revient plus souvent
  if (note.facile === 2) base.push('facile');
  if (note.dur === 2) base.push('dur');
  if (note.bas === 2) base.push('haut');
  const retirer = (liste: Element[], el: Element, combien: number) => {
    for (let k = 0; k < combien; k += 1) { const i = liste.indexOf(el); if (i >= 0) liste.splice(i, 1); }
  };
  retirer(base, 'bas', faits.bas); retirer(base, 'haut', faits.haut); retirer(base, 'dur', faits.dur); retirer(base, 'facile', faits.facile);
  // Deux séances de jambes seulement avec assez de séances ; une seule à partir de 2 fois du padel
  const basMax = n >= 5 && padels < 2 ? 2 : 1;
  let enTrop = Math.max(0, faits.bas + base.filter((e) => e === 'bas').length - basMax);
  while (enTrop > 0) { base.splice(base.lastIndexOf('bas'), 1); enTrop -= 1; } // on retire la 2e, pas la 1re
  // Le padel compte comme une séance intense : chaque fois remplace un fractionné
  retirer(base, 'dur', padels);
  // Le renforcement est toujours gardé : 2 séances avec du padel ou 5 séances et plus, sinon 1
  const minMuscu = padels >= 1 || n >= 5 ? 2 : 1;
  let manque = Math.max(0, minMuscu - faits.bas - faits.haut);
  const garde: typeof base = [];
  for (const el of base.slice()) {
    if (manque > 0 && (el === 'bas' || el === 'haut') && !(el === 'haut' && garde.includes('haut') && base.includes('bas'))) {
      garde.push(el); base.splice(base.indexOf(el), 1); manque -= 1;
    }
  }
  // Le reste par ordre de préférence (à préférence égale, l'ordre de l'objectif) ;
  // ce que tu aimes pas trop n'est pas ajouté en plus du minimum utile
  const reste = base.map((el, i) => ({ el, i })).filter((x) => note[x.el] > 0)
    .sort((a, b) => note[b.el] - note[a.el] || a.i - b.i).map((x) => x.el);
  const priorites = garde.concat(reste);
  elements.push(...priorites.slice(0, Math.max(0, aPlacer - legeres - elements.length)));
  // La veille d'un tournoi, pas de séance intense : s'il y a plus de séances intenses que de jours
  // possibles, les dernières deviennent un cardio facile (ou une séance légère si tu n'aimes pas ça)
  const intense = (el: Element) => estDure(CHARGE_ELEMENT[el]) || el === 'test';
  const possibles = jours.filter((d) => !fixes[d] && !estTournoi(ajouterJours(d, 1))).length;
  if (tournoisAVenir || estTournoi(ajouterJours(semaineJours[6], 1))) {
    // Un seul jour possible, et aucun renforcement fait : on regroupe haut et bas en corps entier
    if (possibles === 1 && !elements.includes('test') && !faits.bas && !faits.haut && elements.includes('bas') && elements.includes('haut')) {
      elements[elements.indexOf('bas')] = 'complet';
      elements.splice(elements.indexOf('haut'), 1);
    }
    while (elements.filter(intense).length > possibles) {
      const i = elements.map(intense).lastIndexOf(true);
      elements[i] = note.facile > 0 && elements.filter((e) => e === 'facile').length < 2 ? 'facile' : 'leger';
    }
    if (elements.length < aPlacer - legeres && note.facile > 0 && elements.filter((e) => e === 'facile').length < 2) elements.push('facile');
  }
  while (elements.length < aPlacer) elements.push('leger');

  // 4. Le placement ; si les règles l'empêchent, on allège une séance (en gardant le bas du corps et le test)
  const avant = seancesQuiComptent(ajouterJours(debut, -1)).map(chargeSeance).reduce((a, c) => ({
    jambesDur: a.jambesDur || c.jambesDur, hautDur: a.hautDur || c.hautDur, course: a.course || c.course
  }), chargeSeance(null));
  const longue = ['endurance', 'evenement', 'perte'].includes(objectif) && facile === 'course';
  const optionsPlacement = { longue };
  let choix = placerElements(jours, fixes, elements, avant, estTournoi, optionsPlacement);
  while (!choix) {
    const ordre: Element[] = ['facile', 'dur', 'haut', 'bas', 'complet', 'test'];
    const cible = ordre.find((el) => elements.lastIndexOf(el) >= 0 && !(el === 'bas' && elements.filter((e) => e === 'bas').length === 1 && ordre.slice(0, 3).some((x) => elements.includes(x))));
    if (!cible) { elements.pop(); } else elements[elements.lastIndexOf(cible)] = 'leger';
    choix = placerElements(jours, fixes, elements, avant, estTournoi, optionsPlacement);
  }

  const place = choix;

  // 5. Les séances, dans l'ordre de la semaine (haut A puis haut B, bas A puis bas B)
  const compte = { haut: faits.haut, bas: faits.bas, muscu: faits.haut + faits.bas, facile: faits.facile };
  let numero = semaine * 7;
  jours.forEach((d) => {
    numero += 1;
    const el = fixes[d] || place[d];
    let s: SeancePrevue;
    if (choisies[d]) s = { ...choisies[d] };
    else if (el === 'pause') s = { type: 'repos', intensite: 'repos', pause: true, titre: 'Pause', description: 'Pas de séance imposée pendant ta pause. Bouge si tu en as envie.' };
    else if (el === 'padel') s = { type: 'padel', intensite: 'intense', titre: 'Tournoi de padel', description: 'Compte comme une séance intense. Échauffe-toi 10 min avant le premier match et bois régulièrement.' };
    else if (el === 'lendemain') {
      s = seanceLegere(false, numero, r, pref);
      s.lendemainTournoi = true; s.titre = 'Séance légère, lendemain de tournoi';
      s.pourquoi = 'Une séance légère pour récupérer du tournoi en bougeant. Si tu te sens fatigué, fais seulement la mobilité.';
    }
    else if (el === 'leger') {
      s = seanceLegere(false, numero, r, pref);
      if (estTournoi(ajouterJours(d, 1))) {
        s = seanceLegere(true, numero, r, { ...pref, mobilite: pref.mobilite === 'pasTrop' ? 'ok' : pref.mobilite });
        s.type = 'leger'; s.veilleTournoi = true; s.titre = 'Mobilité, veille de tournoi';
        s.pourquoi = 'Séance légère la veille du tournoi : un peu de mobilité pour arriver frais et délié.';
      }
    } else if (el === 'complet') {
      s = seanceMuscu(p, adapt, 'complet', semaine % 2 === 0 ? 'A' : 'B', r, numero, { semaine, phase,
        mode, court: (note.bas === 0 && mode === 'salle') || plusCourt,
        pourquoi: 'Haut et bas du corps regroupés : avec tes tournois, c’est le seul jour possible pour une séance intense cette semaine.'
      });
      compte.bas += 1; compte.haut += 1; compte.muscu += 1;
    }
    else if (el === 'test' && besoin) s = seanceTest(besoin);
    else if (el === 'bas' || el === 'haut') {
      const court = note[el] === 0 || plusCourt;
      let pourquoi: string | null = null;
      if (court) {
        pourquoi = padels
          ? 'Séance de renforcement gardée, en version courte : elle protège tes genoux, ton dos et tes épaules, très sollicités au padel.'
          : 'Séance de renforcement gardée, en version courte : elle protège tes genoux et ton dos.';
      } else if (mode === 'poids' && lieuxDisponibles(p).includes('salle')) {
        pourquoi = 'Circuit au poids du corps plutôt que la salle, comme tu préfères.';
      }
      // A et B alternent aussi d'une semaine à l'autre
      if (plusCourt && note[el] !== 0) pourquoi = allegee === 'reprise' ? 'Version courte : semaine de reprise après ta pause.' : 'Version courte : semaine de maintien entre deux phases.';
      s = seanceMuscu(p, adapt, el, (compte[el] + semaine) % 2 === 0 ? 'A' : 'B', r, compte.muscu + semaine, { mode, court, pourquoi, semaine, phase });
      compte[el] += 1; compte.muscu += 1;
    } else if (el === 'dur') {
      s = dur === 'fractionne' ? seanceCardio(objectif === 'performance' ? 'agilite' : 'fractionne', r, semaine, phase) : seanceCardio(`${dur}-fractionne`, r, semaine, phase);
    } else if (el === 'facile') {
      // Course : la première est un footing, la suivante une sortie longue (endurance, événement, perte de poids)
      // La sortie longue : la dernière course facile de la semaine
      const derniere = jours.filter((x) => place[x] === 'facile').pop();
      s = facile === 'course' ? seanceCardio(longue && d === derniere ? 'longue' : 'footing', r, semaine) : seanceCardio(facile, r, semaine);
      compte.facile += 1;
    }
    else s = { type: 'repos', intensite: 'repos', titre: 'Repos', description: 'Journée sans séance.' };
    s.id = `plan-${d}`;
    plan.jours[d] = s;
  });
  plan.genere = aujourdhui;
  plan.version = VERSION_PLAN;
  return { ...d0.plansSport, [lundi]: plan };
}

/**
 * Après un changement (réel noté, tournoi, réglages) : on réorganise le reste de la semaine.
 * Aujourd'hui est reconstruit seulement s'il n'y a encore rien de noté.
 */
export function reorganiser(d: DonneesSport, aujourdhui: string, lundi = lundiDe(aujourdhui)): PlansSport {
  if (ajouterJours(lundi, 6) < aujourdhui) {
    // Semaine passée : on n'y touche pas. Mais la semaine dernière compte pour la fatigue de celle-ci.
    return ajouterJours(lundi, 7) === lundiDe(aujourdhui) ? reorganiser(d, aujourdhui, lundiDe(aujourdhui)) : d.plansSport;
  }
  // Les semaines suivantes déjà construites dépendent de celle-ci : on les refera à l'affichage
  const plansSport = Object.fromEntries(Object.entries(d.plansSport).filter(([l]) => l <= lundi));
  const planExiste = plansSport[lundi]?.jours[aujourdhui];
  const depuis = lundi > aujourdhui ? lundi : seancesDuJour(d.seances, aujourdhui).length && planExiste ? ajouterJours(aujourdhui, 1) : aujourdhui;
  if (depuis > ajouterJours(lundi, 6)) return plansSport;
  return planifierSemaine({ ...d, plansSport }, aujourdhui, lundi, depuis);
}

/** Le plan d'une semaine (construit s'il n'existe pas encore), et toutes les semaines à enregistrer */
export function planDeLaSemaine(d: DonneesSport, aujourdhui: string, lundi: string): { plan: PlanSemaine; plansSport: PlansSport } | null {
  if (!d.profil.sportReglages) return null;
  const existant = d.plansSport[lundi];
  let plansSport = d.plansSport;
  if (!existant) {
    if (ajouterJours(lundi, 6) < aujourdhui) return { plan: { jours: {} }, plansSport }; // semaine passée sans plan
    plansSport = planifierSemaine(d, aujourdhui, lundi, lundi > aujourdhui ? lundi : aujourdhui);
  } else if (existant.version !== VERSION_PLAN) {
    // Semaine construite par une ancienne version : les repos partout, puis on refait la suite
    const jours = Object.fromEntries(Object.entries(existant.jours).map(([date, s]) => [date, s && avecNouveauxRepos(s)]));
    plansSport = { ...plansSport, [lundi]: { ...existant, jours, version: VERSION_PLAN } };
    if (ajouterJours(lundi, 6) >= aujourdhui) plansSport = reorganiser({ ...d, plansSport }, aujourdhui, lundi);
  }
  return { plan: plansSport[lundi], plansSport };
}

/** Les titres des séances à venir, cette semaine et la suivante */
export function photoPlan(d: DonneesSport, aujourdhui: string): Record<string, string> {
  const lundi = lundiDe(aujourdhui);
  const photo: Record<string, string> = {};
  let plansSport = d.plansSport;
  [lundi, ajouterJours(lundi, 7)].forEach((l) => {
    const r = planDeLaSemaine({ ...d, plansSport }, aujourdhui, l);
    if (!r) return;
    plansSport = r.plansSport;
    joursDeLaSemaine(l).forEach((date) => { if (date > aujourdhui && r.plan.jours[date]) photo[date] = r.plan.jours[date].titre; });
  });
  return photo;
}
/** Ce qui a changé après une réorganisation, par rapport à une photo prise avant */
export function changementsPlan(d: DonneesSport, aujourdhui: string, avant: Record<string, string>): { date: string; avant: string; apres: string }[] {
  const fin = ajouterJours(lundiDe(aujourdhui), jourSemaine(aujourdhui) === 6 ? 13 : 6);
  const apres = photoPlan(d, aujourdhui);
  return Object.keys(apres).filter((date) => date <= fin && avant[date] && avant[date] !== apres[date]).sort()
    .map((date) => ({ date, avant: avant[date], apres: apres[date] }));
}
