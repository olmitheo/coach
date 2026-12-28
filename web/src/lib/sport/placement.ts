import { ajouterJours, jourSemaine } from "@/lib/calculs/dates";
import type { Seance, SeancePrevue } from "@/lib/types";

// Les règles de la semaine : ce que chaque séance fatigue, et où elle peut aller.

/** jambesDur, hautDur : séance intense pour ce groupe ; course : les jambes ont travaillé, à ménager le lendemain */
export type Charge = { jambesDur: boolean; hautDur: boolean; course: boolean };

/** La charge d'une séance prévue ou faite */
export function chargeSeance(s: SeancePrevue | Seance | null | undefined): Charge {
  const c = { jambesDur: false, hautDur: false, course: false };
  if (!s || s.type === 'repos' || ('statut' in s && s.statut === 'pas-faite')) return c;
  const t = s.type;
  if (t === 'padel') c.jambesDur = true;
  if (t === 'muscu') {
    const zone = s.focus || s.zone || 'complet';
    if (zone !== 'haut') c.jambesDur = true;
    if (zone !== 'bas') c.hautDur = true;
  }
  if (t === 'cardio') {
    c.course = true; // course, vélo, rameur
    if (/fractionne|agilite/.test(s.sorte ?? '')) c.jambesDur = true;
  }
  if (t === 'fractionne') { c.course = true; c.jambesDur = true; }
  if (['footing', 'velo', 'rameur'].includes(t)) c.course = true;
  return c; // test, léger, récupération, mobilité, autre : rien qui bloque le lendemain
}
export function estDure(c: Charge): boolean { return c.jambesDur || c.hautDur; }

// Les éléments de la semaine. bas, haut : muscu ; dur : fractionné (ou vitesse et appuis) ;
// facile : cardio facile ; complet : haut et bas regroupés ; lendemain : après un tournoi
export const CHARGE_ELEMENT = {
  test: { jambesDur: false, hautDur: false, course: false },
  bas: { jambesDur: true, hautDur: false, course: false },
  haut: { jambesDur: false, hautDur: true, course: false },
  dur: { jambesDur: true, hautDur: false, course: true },
  facile: { jambesDur: false, hautDur: false, course: true },
  leger: { jambesDur: false, hautDur: false, course: false },
  repos: { jambesDur: false, hautDur: false, course: false },
  padel: { jambesDur: true, hautDur: false, course: false },
  lendemain: { jambesDur: false, hautDur: false, course: false },
  complet: { jambesDur: true, hautDur: true, course: false },
  pause: { jambesDur: false, hautDur: false, course: false }
} satisfies Record<string, Charge>;
export type Element = keyof typeof CHARGE_ELEMENT;
type ElementLibre = 'bas' | 'haut' | 'dur' | 'facile';
export type Placement = Partial<Record<string, Element>>;

// Ordre d'importance des séances selon l'objectif (les premières sont gardées en priorité)
export const PRIORITES_SPORT: Record<string, ElementLibre[] | undefined> = {
  perte: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile'],
  masse: ['bas', 'haut', 'haut', 'bas', 'facile', 'dur'],
  endurance: ['dur', 'bas', 'facile', 'haut', 'haut', 'bas'],
  evenement: ['dur', 'bas', 'facile', 'haut', 'haut', 'bas'],
  performance: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile'],
  autre: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile']
};

export type ElementFait = 'test' | 'bas' | 'haut' | 'dur' | 'facile' | 'leger' | 'padel' | 'autre';
/** Ce qu'une séance faite ou prévue représente dans la semaine */
export function elementsDe(s: SeancePrevue | Seance | null | undefined): ElementFait[] {
  if (!s || s.type === 'repos' || ('statut' in s && s.statut === 'pas-faite')) return [];
  const t = s.type;
  if (t === 'test') return ['test'];
  if (t === 'padel') return ['padel'];
  if (t === 'muscu') {
    const zone = s.focus || s.zone || 'complet';
    return zone === 'complet' ? ['bas', 'haut'] : [zone];
  }
  if (t === 'cardio') return [/fractionne|agilite/.test(s.sorte ?? '') ? 'dur' : 'facile'];
  if (t === 'fractionne') return ['dur'];
  if (['footing', 'velo', 'rameur'].includes(t)) return ['facile'];
  if (['leger', 'recup', 'mobilite', 'marche'].includes(t)) return ['leger'];
  return ['autre'];
}

// Place les éléments sur les jours libres : on essaie toutes les possibilités et on garde la meilleure.
// Règles strictes : jamais deux séances dures du même groupe à moins de 48 h ; pas de séance intense
// la veille d'un tournoi ; pas de séance de jambes juste après une course ; test sur des jambes fraîches.
// options.longue : la dernière séance facile est une sortie longue (de préférence le week-end)
const estWeekEnd = (d: string) => jourSemaine(d) >= 5;
export function placerElements(
  jours: string[], fixes: Partial<Record<string, Element>>, elements: Element[], avant: Charge,
  estTournoi: (date: string) => boolean, options: { longue?: boolean } = {},
): Placement | null {
  const libres = jours.filter((d) => !fixes[d]);
  const aPlacer = elements.concat(Array<Element>(Math.max(0, libres.length - elements.length)).fill('repos'));
  let meilleur: Placement | null = null;
  let meilleurScore = Infinity;
  const choix: Placement = {};

  const elementDe = (d: string) => fixes[d] || (choix[d] as Element);
  const chargeDe = (d: string, i: number): Charge => (i < 0 ? avant : CHARGE_ELEMENT[elementDe(d)]);
  const autorise = (el: Element, i: number): boolean => {
    const d = jours[i];
    const p = chargeDe(jours[i - 1], i - 1);
    const c = CHARGE_ELEMENT[el];
    const veille = i + 1 < jours.length ? fixes[jours[i + 1]] === 'padel' : estTournoi(ajouterJours(d, 1));
    if (veille && (estDure(c) || el === 'test')) return false;
    if (c.jambesDur && p.jambesDur) return false;
    if (c.hautDur && p.hautDur) return false;
    const fixeApres = i + 1 < jours.length ? fixes[jours[i + 1]] : undefined;
    const n = fixeApres ? CHARGE_ELEMENT[fixeApres] : null; // un jour fixé juste après
    if (n && ((c.jambesDur && n.jambesDur) || (c.hautDur && n.hautDur))) return false;
    if (el === 'bas' && p.course) return false;
    if (el === 'test' && estDure(p)) return false;
    return true;
  };
  const score = () => {
    let s = 0;
    const durs = jours.map((d, i) => estDure(chargeDe(d, i)));
    const avantDur = estDure(avant);
    durs.forEach((dur, i) => {
      const prec = i ? durs[i - 1] : avantDur;
      const prec2 = i > 1 ? durs[i - 2] : (i === 1 ? avantDur : false);
      if (dur && prec) s += 1; // deux jours durs de suite (groupes différents) : possible, mais mieux espacés
      if (dur && prec && prec2) s += 10;
    });
    const el = jours.map(elementDe);
    const charges = el.map((x) => CHARGE_ELEMENT[x]);
    el.forEach((x, i) => {
      if (x === 'facile' && el[i + 1] === 'dur') s += 5; // pas de footing la veille du fractionné
      if (x === 'facile' && i && el[i - 1] === 'dur') s += 3; // ni le lendemain
      if (i > 1 && charges[i].jambesDur && charges[i - 2].jambesDur && x !== 'padel') s += 2; // jambes : mieux 72 h que 48 h
      if (x === 'facile' && el[i + 1] === 'facile') s += 1; // deux courses de suite
    });
    if (options.longue) {
      const derniere = jours.filter((d) => choix[d] === 'facile').pop();
      if (derniere && !estWeekEnd(derniere)) s += 4; // la sortie longue, de préférence le week-end
    }
    libres.forEach((d, k) => {
      if (choix[d] === 'repos' && d !== jours[jours.length - 1]) s += 4; // le repos de préférence le dimanche
      if (choix[d] === 'test') s += 50 * k;
      if (choix[d] === 'complet') s += k; // le corps entier en début de semaine
    });
    return s;
  };
  const essayer = (i: number, restants: Element[]): void => {
    if (i === jours.length) {
      const s = score();
      if (s < meilleurScore) { meilleurScore = s; meilleur = { ...choix }; }
      return;
    }
    const d = jours[i];
    if (fixes[d]) return essayer(i + 1, restants);
    const vus = new Set<Element>();
    restants.forEach((el, k) => {
      if (vus.has(el)) return; // même élément déjà essayé à ce jour
      vus.add(el);
      if (!autorise(el, i)) return;
      choix[d] = el;
      essayer(i + 1, restants.filter((_, j) => j !== k));
      delete choix[d];
    });
  };
  essayer(0, aPlacer);
  return meilleur;
}
