import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, DonneesWhoop, LigneWhoop, PlanSemaine, PlansSport, Profil, Seance, SeancePrevue } from "@/lib/types";
import { allureDe, estActivite, seanceRealisee, seancesDuJour, TYPES_REELS } from "./bases";
import { preferencesSport, sportFacile } from "./preferences";
import { typeDepuisWhoop } from "./reconnaitre-whoop";
import { majReferencesDepuis } from "./references";
import { seanceCardio, seanceLegere } from "./seances";
import { planDeLaSemaine, reorganiser, semaineDepuisDebut } from "./semaine";

// Ce que l'appli fait des données Whoop déjà reçues. Les appels à Whoop sont dans la fonction Supabase « whoop ».

const JOURS_DEPENSE_WHOOP = 14; // la dépense : moyenne des 14 derniers jours complets…
const JOURS_DEPENSE_MINIMUM = 7; // …s'il y en a au moins 7
const RECUP_BASSE = 34; // sous 34 %, Whoop affiche la récupération en rouge
const RECUP_HAUTE = 67; // à partir de 67 %, en vert ; entre les deux, en orange
const RECUP_ALLEGER = 50; // sous 50 %, on propose la version légère d'une séance intense
const SEANCE_WHOOP_MIN = 10; // les activités de moins de 10 minutes sont ignorées
export const EFFORT_MAXIMUM = 21;

export function couleurRecup(score: number): "haute" | "moyenne" | "basse" {
  return score >= RECUP_HAUTE ? "haute" : score >= RECUP_BASSE ? "moyenne" : "basse";
}

const du = (lignes: LigneWhoop[], type: LigneWhoop["type"], date: string) => lignes.filter((l) => l.type === type && l.jour === date);

export function recuperationDu(lignes: LigneWhoop[], date: string): (DonneesWhoop & { score: number }) | null {
  const r = du(lignes, "recuperation", date)[0]?.donnees;
  return r && r.etat === "SCORED" && !r.calibrage && typeof r.score === "number" ? { ...r, score: r.score } : null;
}
/** L'effort de la journée (le « strain » de Whoop, de 0 à 21) : il monte au fil du jour */
export function effortDu(lignes: LigneWhoop[], date: string): number | null {
  const cycles = du(lignes, "cycle", date).filter((l) => typeof l.donnees.effort === "number")
    .sort((a, b) => String(b.donnees.debut).localeCompare(String(a.donnees.debut)));
  return cycles[0]?.donnees.effort ?? null;
}
export function sommeilDu(lignes: LigneWhoop[], date: string): { minutes: number; performance?: number | null } | null {
  const nuits = du(lignes, "sommeil", date).filter((l) => !l.donnees.sieste && l.donnees.etat === "SCORED").map((l) => l.donnees);
  if (!nuits.length) return null;
  const principale = nuits.reduce((a, b) => ((b.minutes || 0) > (a.minutes || 0) ? b : a));
  return { minutes: nuits.reduce((t, n) => t + (n.minutes || 0), 0), performance: principale.performance };
}

/** « 7 h 05 » */
export const texteMinutes = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;

const NOMS_WHOOP: Record<string, string | undefined> = {
  activity: 'Non précisée', other: 'Non précisée', walking: 'Marche', 'race walking': 'Marche rapide', 'dog walking': 'Promenade du chien', hiking: 'Randonnée', 'hiking rucking': 'Randonnée', rucking: 'Marche avec sac',
  running: 'Course', 'trail running': 'Trail', 'track & field': 'Athlétisme', padel: 'Padel', 'paddle tennis': 'Padel', tennis: 'Padel', 'table tennis': 'Tennis de table', pickleball: 'Pickleball', squash: 'Squash', badminton: 'Badminton',
  cycling: 'Vélo', 'mountain biking': 'VTT', spinning: 'Vélo en salle', spin: 'Vélo en salle', rowing: 'Rameur', weightlifting: 'Muscu', powerlifting: 'Force athlétique', 'functional fitness': 'Entraînement fonctionnel', 'strength trainer': 'Muscu', crossfit: 'CrossFit',
  hiit: 'HIIT', soccer: 'Football', football: 'Football américain', basketball: 'Basket', volleyball: 'Volley', handball: 'Handball', rugby: 'Rugby', baseball: 'Baseball', golf: 'Golf', dance: 'Danse', swimming: 'Natation', surfing: 'Surf',
  paddleboarding: 'Paddle', kayaking: 'Kayak', skiing: 'Ski', snowboarding: 'Snowboard', 'cross country skiing': 'Ski de fond', 'ice skating': 'Patinage', 'rock climbing': 'Escalade', climbing: 'Escalade', climber: 'Escalade',
  boxing: 'Boxe', kickboxing: 'Kick-boxing', 'martial arts': 'Arts martiaux', 'jiu jitsu': 'Jiu-jitsu', wrestling: 'Lutte', gymnastics: 'Gymnastique', 'jumping rope': 'Corde à sauter', elliptical: 'Vélo elliptique', stairmaster: 'Escaliers', 'horseback riding': 'Équitation', triathlon: 'Triathlon', duathlon: 'Duathlon',
  yoga: 'Yoga', 'hot yoga': 'Yoga', pilates: 'Pilates', stretching: 'Étirements', meditation: 'Méditation', sauna: 'Sauna', 'ice bath': 'Bain froid', breathwork: 'Respiration'
};
/** Le nom français d'un sport Whoop : jamais de nom en anglais */
export function nomSportWhoop(sport: string | null | undefined): string {
  const s = String(sport || "activity").toLowerCase().replace(/[_-]/g, " ").trim();
  const nom = NOMS_WHOOP[s];
  if (nom) return nom;
  const type = typeDepuisWhoop(s);
  if (type === "footing") return "Course";
  return (type !== "autre" && TYPES_REELS[type]?.nom) || "Autre sport";
}

/** La séance prévue ce jour-là correspond-elle à ce que Whoop a enregistré ? */
function correspondAuPrevu(type: string, prevu: SeancePrevue | undefined): boolean {
  if (!prevu) return false;
  if (type === "padel") return prevu.type === "padel";
  if (type === "muscu") return prevu.type === "muscu";
  if (type === "mobilite" || type === "marche") return ["leger", "recup"].includes(prevu.type);
  if (prevu.type !== "cardio") return false;
  const sorte = prevu.sorte ?? "";
  if (type === "footing") return ["footing", "longue", "fractionne", "agilite"].includes(sorte);
  if (type === "velo") return /^velo/.test(sorte);
  if (type === "rameur") return /^rameur/.test(sorte);
  return false;
}
/** Même famille d'effort (pour reconnaître une séance déjà notée à la main) */
function memeFamille(a: string, b: string): boolean {
  const famille = (t: string) => (t === "fractionne" ? "footing" : t);
  return famille(a) === famille(b);
}

const POIDS_TYPE: Record<string, number | undefined> = { marche: 0, autre: 1, mobilite: 1 }; // à choisir en dernier ; les vrais sports : 2

/**
 * Remplit la séance prévue d'un jour avec ce que Whoop a enregistré :
 *  - la séance Whoop qui correspond au prévu devient « fait comme prévu » ;
 *  - sinon la plus importante devient « j'ai fait autre chose » ;
 *  - les autres restent « ajoutées ». Rien n'est touché si la séance est déjà notée à la main.
 * Renvoie null si rien ne change.
 */
function remplirPrevu(seances: Seance[], plansSport: PlansSport, jour: string): Seance[] | null {
  const prevu = plansSport[lundiDe(jour)]?.jours[jour];
  if (!prevu || prevu.type === "repos") return null;
  const duJour = seancesDuJour(seances, jour);
  // Noté à la main (fait, autre chose) : on garde. « Pas faite » : Whoop peut montrer le contraire.
  if (duJour.some((s) => s.source !== "whoop" && s.statut !== "ajoutee" && s.statut !== "pas-faite")) return null;
  const candidates = duJour.filter((s) => s.source === "whoop" && !s.enPlus);
  if (!candidates.length) return null;
  const poids = (s: Seance) => POIDS_TYPE[s.type] ?? 2;
  const correspond = (s: Seance) => correspondAuPrevu(s.type === "fractionne" ? "footing" : s.type, prevu);
  const choisie = candidates.slice().sort((a, b) => Number(correspond(b)) - Number(correspond(a)) || poids(b) - poids(a) || (b.duree || 0) - (a.duree || 0))[0];
  const comme = correspond(choisie);
  const pasFaite = duJour.find((s) => s.statut === "pas-faite");
  if (pasFaite && !comme) return null; // la séance prévue reste « pas faite », le reste est en plus

  let change = !!pasFaite;
  const suite = seances.filter((s) => s !== pasFaite).map((s) => {
    if (!candidates.includes(s)) return s;
    const n: Seance = { ...s };
    if (s === choisie) {
      n.statut = comme ? "fait" : "autre";
      n.planId = prevu.id;
      if (comme) {
        if (n.type === "footing" && prevu.sorte === "fractionne") n.type = "fractionne";
        if (prevu.sorte) n.sorte = prevu.sorte;
        if (n.type === "muscu") { n.focus = prevu.focus; n.zone = prevu.focus; }
      }
    } else { n.statut = "ajoutee"; delete n.planId; }
    if (n.statut !== s.statut || n.type !== s.type || n.planId !== s.planId) change = true;
    return n;
  });
  return change ? suite : null;
}

/** La dépense mesurée par Whoop : moyenne des journées complètes récentes. Renvoie la même si elle ne bouge pas. */
export function mesurerDepense(p: Pick<Profil, "depenseWhoop">, lignes: LigneWhoop[], aujourdhui: string): Profil["depenseWhoop"] {
  const avant = p.depenseWhoop;
  const debut = ajouterJours(aujourdhui, -JOURS_DEPENSE_WHOOP);
  const jours = lignes.flatMap(({ type, jour, donnees: w }) =>
    type === "cycle" && jour >= debut && jour < aujourdhui && w.fin && w.etat === "SCORED" && w.kcal && w.kcal > 800 ? [{ jour, kcal: w.kcal }] : []);
  if (jours.length < JOURS_DEPENSE_MINIMUM) return avant;
  const derniere = jours.reduce((m, l) => (l.jour > m ? l.jour : m), "");
  const kcal = Math.round(jours.reduce((t, l) => t + l.kcal, 0) / jours.length / 10) * 10;
  // (petit écart ignoré : l'objectif ne bouge pas pour 10 kcal)
  if (!avant || Math.abs(avant.kcal - kcal) >= 30 || avant.jours !== jours.length) {
    return { kcal, jours: jours.length, depuis: avant ? avant.depuis : aujourdhui, maj: aujourdhui, derniere };
  }
  return avant.derniere === derniere ? avant : { ...avant, derniere }; // la mesure est toujours fraîche
}

export type ApresWhoop = { change: boolean; profil: Profil; seances: Seance[]; plansSport: PlansSport };

/** Les séances réelles et la dépense, d'après les lignes Whoop. nouvelle donne l'identifiant d'une séance ajoutée, et son heure si on la connaît. */
export function appliquerWhoop(d: DonneesSport, lignes: LigneWhoop[], aujourdhui: string, nouvelle: (ligne: LigneWhoop) => Pick<Seance, "id" | "noteeLe">): ApresWhoop {
  let { profil, seances } = d;
  // la semaine doit exister pour savoir ce qui était prévu
  let plansSport = planDeLaSemaine(d, aujourdhui, lundiDe(aujourdhui))?.plansSport ?? d.plansSport;
  let change = false;
  const semainesTouchees = new Set<string>();
  const ignorees = new Set(profil.whoopIgnorees || []);

  // Deux appareils ont pu importer la même séance : on n'en garde qu'une
  const vues = new Set<string | undefined>();
  seances = seances.filter((s) => {
    if (s.source !== "whoop" || !s.whoop) return true;
    if (vues.has(s.whoop.id)) return false;
    vues.add(s.whoop.id);
    return true;
  });
  if (seances.length !== d.seances.length) change = true;
  const modifier = (id: string, modif: (s: Seance) => Seance) => {
    seances = seances.map((s) => (s.id === id ? modif(s) : s));
    change = true;
  };

  lignes.filter((l) => l.type === "seance").forEach((ligne) => {
    const { whoop_id: id, jour, donnees: w } = ligne;
    if (jour > aujourdhui || (w.minutes || 0) < SEANCE_WHOOP_MIN || (id && ignorees.has(id))) return;
    if (d.depart && jour < d.depart.date) return; // d'avant le nouveau départ : reste dans l'historique Whoop
    const infos = { id, sport: w.sport, kcal: w.kcal, fcMoy: w.fcMoy, fcMax: w.fcMax, effort: w.effort };
    const type = typeDepuisWhoop(w.sport);
    const distance = w.distance ? Math.round(w.distance / 10) / 100 : null;

    // 1. Déjà importée : on met à jour les chiffres Whoop (sans toucher à ce qui a été noté)
    const deja = seances.find((s) => s.whoop?.id === id && s.whoop);
    if (deja) {
      if (JSON.stringify(deja.whoop) !== JSON.stringify(infos)) modifier(deja.id, (s) => ({ ...s, whoop: infos }));
      const aJour = { ...deja, whoop: infos };
      if (estActivite(aJour) && (deja.statut !== "ajoutee" || deja.planId)) { // une marche ne remplit plus la séance prévue
        modifier(deja.id, (s) => ({ ...s, statut: "ajoutee", planId: undefined }));
        semainesTouchees.add(lundiDe(jour));
      }
      if (deja.source === "whoop" && deja.type === "autre" && type !== "autre") modifier(deja.id, (s) => ({ ...s, type }));
      return;
    }
    // 2. Une séance notée à la main le même jour, de la même famille : on la complète
    const prevu = plansSport[lundiDe(jour)]?.jours[jour];
    const notee = seancesDuJour(seances, jour).find((s) => !s.whoop && seanceRealisee(s)
      && (memeFamille(s.type, type) || (s.statut === "fait" && correspondAuPrevu(type, prevu))));
    if (notee) {
      modifier(notee.id, (s) => ({ ...s, whoop: infos, ...(!s.distance && distance && TYPES_REELS[s.type]?.course ? { distance } : {}) }));
      return;
    }
    // 3. Une nouvelle séance réelle (l'étape 4 dit si elle remplit la séance prévue)
    const seance: Seance = {
      ...nouvelle(ligne), date: jour, statut: "ajoutee", type, duree: w.minutes, source: "whoop", whoop: infos,
      ...(type === "muscu" ? { zone: "complet" as const } : {}),
      ...(distance && TYPES_REELS[type]?.course ? { distance, allure: Math.round(allureDe(w.minutes, distance) ?? 0) } : {}),
    };
    seances = [...seances, seance];
    change = true;
    if (estActivite(seance)) return; // une marche ne change rien à la semaine
    profil = majReferencesDepuis({ ...d, profil, seances, plansSport }, seance);
    semainesTouchees.add(lundiDe(jour));
  });

  // 4. Un jour où une séance était prévue : la séance Whoop devient le « réel » de cette séance
  new Set(seances.filter((s) => s.source === "whoop").map((s) => s.date)).forEach((jour) => {
    const suite = remplirPrevu(seances, plansSport, jour);
    if (suite) { seances = suite; semainesTouchees.add(lundiDe(jour)); change = true; }
  });

  // La suite de la semaine se réorganise avec ce qui a vraiment été fait (la semaine dernière compte aussi)
  const lundi = lundiDe(aujourdhui);
  if (semainesTouchees.has(lundi) || semainesTouchees.has(ajouterJours(lundi, -7))) {
    plansSport = reorganiser({ ...d, profil, seances, plansSport }, aujourdhui, lundi);
  }

  const depenseWhoop = mesurerDepense(profil, lignes, aujourdhui);
  if (depenseWhoop !== profil.depenseWhoop) { profil = { ...profil, depenseWhoop }; change = true; }
  return { change, profil, seances, plansSport };
}

/** À la déconnexion de Whoop : on retire tout ce qui en vient (promis dans la politique de confidentialité) */
export function retirerDonneesWhoop(d: DonneesSport, aujourdhui: string): Omit<ApresWhoop, "change"> {
  const seances = d.seances.filter((s) => s.source !== "whoop").map((s) => ({ ...s, whoop: undefined }));
  const profil = { ...d.profil, depenseWhoop: undefined };
  const plansSport = seances.length !== d.seances.length ? reorganiser({ ...d, profil, seances }, aujourdhui) : d.plansSport;
  return { profil, seances, plansSport };
}

// ----- Récupération basse : la séance du jour en version plus légère -----

export function seanceAAlleger(s: SeancePrevue | undefined): s is SeancePrevue {
  return !!s && !s.legere && (s.intensite === "intense" || s.type === "test" || (s.type === "cardio" && s.sorte === "longue"));
}

export function versionLegere(p: Profil, s: SeancePrevue, date: string): SeancePrevue {
  const r = p.sportReglages;
  const reduite = Math.round(((s.duree ?? 0) * 0.7) / 5) * 5;
  let l: SeancePrevue = { ...s };
  if (s.type === "muscu") {
    l = { ...s, duree: reduite, exercices: (s.exercices || []).map((e) => (e.series && e.series > 1 ? { ...e, series: e.series - 1 } : e)) };
  } else if (s.type === "test" && r) {
    l = seanceLegere(false, 0, r, preferencesSport(p)); // un test se fait sur des jambes fraîches : on le repousse
  } else if (s.type === "cardio" && s.sorte === "longue") {
    l = { ...s, duree: reduite };
  } else if (s.type === "cardio" && r) {
    const facile = sportFacile(p);
    l = seanceCardio(facile === "course" ? "footing" : facile, r, semaineDepuisDebut(r, lundiDe(date)));
    l.duree = Math.min(l.duree ?? 30, 30);
  }
  return {
    ...l, id: s.id, titre: `${l.titre} · version légère`, legere: true, normale: s,
    pourquoi: "Ta récupération Whoop est basse aujourd’hui : séance allégée pour récupérer sans perdre le fil.",
  };
}

/** Le choix proposé pour la séance du jour : l'alléger, revenir à la normale, ou rien */
export function choixRecupPossible(plan: PlanSemaine, seances: Seance[], lignes: LigneWhoop[], date: string, aujourdhui: string): "legere" | "normale" | null {
  if (date !== aujourdhui || seancesDuJour(seances, date).length) return null;
  const s = plan.jours[date];
  if (s?.legere) return "normale";
  const recup = recuperationDu(lignes, date);
  return recup && recup.score < RECUP_ALLEGER && seanceAAlleger(s) ? "legere" : null;
}

/** Réapplique le choix déjà fait pour ce jour (la semaine a pu être reconstruite) */
export function appliquerChoixRecup(p: Profil, plan: PlanSemaine, seances: Seance[], date: string): PlanSemaine {
  const s = plan.jours[date];
  if (plan.choixRecup?.[date] !== "legere" || !seanceAAlleger(s) || seancesDuJour(seances, date).length) return plan;
  return { ...plan, jours: { ...plan.jours, [date]: versionLegere(p, s, date) } };
}
