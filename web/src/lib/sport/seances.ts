import type { LieuId, LigneExercice, NiveauSport, Profil, ReglagesSport, SeancePrevue, ZoneMuscu } from "@/lib/types";
import type { Adaptation } from "./adaptation";
import { type Exercice, EXERCICES, EXERCICES_LISTE, exercicesBloques, lieuxPoidsDuCorps, nomExercice, versionPourLieux } from "./exercices";
import type { Preferences } from "./preferences";
import type { BesoinTest } from "./references";

// La construction de chaque séance : muscu, circuit, cardio, séance légère, séance test.

type ZoneSimple = 'haut' | 'bas';
export type Variante = 'A' | 'B';

// Les styles se suivent d'une phase à l'autre (répétitions et repos)
export const STYLES_PHASE: { nom: string; texte: string | null }[] = [
  { nom: 'Base', texte: null },
  { nom: 'Volume', texte: 'Phase {n} : séries plus longues, pour changer.' },
  { nom: 'Force', texte: 'Phase {n} : moins de répétitions, charges plus lourdes.' }
];
const REPS_PHASE: Record<NiveauSport, string[]> = {
  debutant: ['12', '15', '10'],
  pratique: ['8–10', '10–12', '6–8'],
  habitue: ['6–8', '8–12', '4–6']
};
const REPOS_PHASE = [0, -30, 30];
export function stylePhase(numero: number): number { return (numero - 1) % STYLES_PHASE.length; }

export const VOLUME_MUSCU: Record<NiveauSport, { series: number; reps: string; repos: number; gainage: string; duree: number }> = {
  debutant: { series: 2, reps: '12', repos: 120, gainage: '30 s', duree: 50 },
  pratique: { series: 3, reps: '8–10', repos: 150, gainage: '45 s', duree: 65 },
  habitue: { series: 4, reps: '6–8', repos: 180, gainage: '60 s', duree: 80 }
};
// Les temps de repos (en secondes). Exercices lourds : ceux qui font travailler plusieurs gros muscles
// avec une charge ; entre 2 et 3 min selon le niveau et la phase. Tous les autres : 1 min 30.
const EXERCICES_LOURDS = ['developpe-couche', 'chest-press', 'developpe-incline', 'dips', 'tractions', 'tirage-vertical',
  'rowing-haltere', 'rowing-machine', 'developpe-militaire', 'squat-barre', 'goblet-squat', 'presse', 'squat-bulgare', 'sdt-roumain', 'hip-thrust'];
const REPOS_AUTRES = 90;
export const REPOS_CIRCUIT = 60;        // entre deux exercices d'un circuit
export const REPOS_TOUR = 150;          // entre deux tours d'un circuit
function reposExercice(id: string, niveau: NiveauSport, style: number, court: boolean): number {
  if (!EXERCICES_LOURDS.includes(id)) return REPOS_AUTRES;
  const repos = Math.max(120, Math.min(180, VOLUME_MUSCU[niveau].repos + REPOS_PHASE[style]));
  return court ? 120 : repos;
}

/** 30 donne « 30 s », 90 « 1 min 30 », 120 « 2 min » */
export function texteRepos(s: number): string {
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')}` : ''}`;
}
/** Une semaine construite par une ancienne version prend les nouveaux temps de repos */
export function avecNouveauxRepos(s: SeancePrevue): SeancePrevue {
  const normale = s.normale && { normale: avecNouveauxRepos(s.normale) };
  if (s.type !== 'muscu') return { ...s, ...normale };
  return {
    ...s, ...normale,
    ...(s.exercices && { exercices: s.exercices.map((e) => ({
      ...e,
      repos: s.mode === 'poids' ? REPOS_CIRCUIT : EXERCICES_LOURDS.includes(e.id) ? Math.max(120, Math.min(180, e.repos || 0)) : REPOS_AUTRES
    })) }),
    ...(s.mode === 'poids' && s.description && {
      description: s.description.replace(/avec [^,]+ de pause, puis .+? de repos entre les tours/, `avec ${texteRepos(REPOS_CIRCUIT)} de pause, puis ${texteRepos(REPOS_TOUR)} de repos entre les tours`)
    })
  };
}

// Deux versions par zone (A et B), avec des exercices différents
const MODELES_MUSCU: Record<ZoneSimple, Record<Variante, Record<NiveauSport, string[]>>> = {
  haut: {
    A: {
      debutant: ['chest-press', 'tirage-vertical', 'elevations-laterales', 'extension-triceps'],
      pratique: ['developpe-couche', 'tirage-vertical', 'elevations-laterales', 'extension-triceps'],
      habitue: ['developpe-couche', 'tractions', 'rowing-machine', 'dips', 'elevations-laterales']
    },
    B: {
      debutant: ['rowing-machine', 'developpe-militaire', 'face-pull', 'curl'],
      pratique: ['rowing-haltere', 'developpe-incline', 'face-pull', 'developpe-militaire', 'curl'],
      habitue: ['rowing-haltere', 'developpe-incline', 'face-pull', 'developpe-militaire', 'curl']
    }
  },
  bas: {
    A: {
      debutant: ['presse', 'leg-curl', 'mollets'],
      pratique: ['squat-barre', 'leg-curl', 'fentes-marchees', 'mollets'],
      habitue: ['squat-barre', 'squat-bulgare', 'leg-curl', 'mollets']
    },
    B: {
      debutant: ['goblet-squat', 'montees-banc', 'fentes-laterales'],
      pratique: ['sdt-roumain', 'squat-bulgare', 'hip-thrust', 'fentes-laterales'],
      habitue: ['sdt-roumain', 'hip-thrust', 'fentes-marchees', 'fentes-laterales']
    }
  }
};
// Deux exercices de gainage en fin de chaque séance de muscu (ils changent d'une séance à l'autre)
const GAINAGE: Record<NiveauSport, string[][]> = {
  debutant: [['planche', 'dead-bug'], ['planche-laterale', 'mountain-climbers']],
  pratique: [['planche', 'dead-bug'], ['planche-laterale', 'pallof'], ['mountain-climbers', 'planche']],
  habitue: [['pallof', 'releves-jambes'], ['planche-laterale', 'mountain-climbers'], ['dead-bug', 'planche']]
};
const MOBILITE = ['livre-ouvert', 'hanche-9090', 'chat-vache', 'mobilite-epaule', 'etirement-psoas', 'etirement-ischios', 'etirement-mollets', 'etirement-pectoraux'];

// Circuits au poids du corps (affichés avec les versions « maison » ou « dehors » des exercices)
const MODELES_POIDS: Record<ZoneSimple, Record<Variante, string[]>> = {
  haut: { A: ['pompes', 'rowing-table', 'superman', 'pompes-piquees'], B: ['developpe-incline', 'rowing-haltere', 'elevations-laterales', 'face-pull', 'curl'] },
  bas: { A: ['squat-barre', 'fentes-marchees', 'montees-banc', 'mollets'], B: ['squat-bulgare', 'sdt-roumain', 'hip-thrust', 'fentes-laterales'] }
};
const TOURS_CIRCUIT: Record<NiveauSport, number> = { debutant: 2, pratique: 3, habitue: 4 };

export type OptionsMuscu = { mode?: 'salle' | 'poids'; court?: boolean; pourquoi?: string | null; semaine?: number; phase?: number };

/** adapt : l'adaptation en cours. options.court : séance peu aimée, 30-35 min, l'essentiel. */
export function seanceMuscu(p: Profil, adapt: Adaptation, focus: ZoneMuscu, variante: Variante, r: ReglagesSport, numero: number, options: OptionsMuscu = {}): SeancePrevue {
  const niveau = r.niveauMuscu;
  const v = VOLUME_MUSCU[niveau];
  const mode = options.mode || 'salle';
  const court = !!options.court;
  const modele = (zone: ZoneSimple, v: Variante) => (mode === 'salle' ? MODELES_MUSCU[zone][v][niveau] : MODELES_POIDS[zone][v]);
  const liste = (zone: ZoneSimple) => modele(zone, variante);
  // Corps entier : les 2 premiers exercices du bas, puis les 2 premiers du haut
  let ids = focus === 'complet' ? liste('bas').slice(0, 2).concat(liste('haut').slice(0, 2)) : liste(focus);
  if (court && focus !== 'complet') ids = ids.slice(0, 3); // les exercices essentiels seulement
  // Circuit : un exercice devenu facile passe à sa variante plus dure (si elle n'est pas déjà dans la séance)
  const adaptPoids: Adaptation['poids'] = mode === 'poids' ? adapt.poids : {};
  const plusDur: string[] = [];
  if (mode === 'poids') {
    ids = ids.map((id) => {
      const cible = adaptPoids[id] && adaptPoids[id].remplace;
      if (cible && !ids.includes(cible)) { plusDur.push(`${nomExercice(cible)} à la place de ${nomExercice(id)}`); return cible; }
      return id;
    });
  }
  const autreVariante: Variante = variante === 'A' ? 'B' : 'A';
  const autre = focus === 'complet' ? [] : modele(focus, autreVariante);
  // Rotation des exercices toutes les 4 semaines ; une nouvelle phase décale encore la rotation
  const phase = options.phase || 1;
  const style = stylePhase(phase);
  const bloc = Math.floor((options.semaine || 0) / 4) + (phase - 1) * 2;
  // La version B évite aussi les exercices que la version A vient de recevoir (2 séances de haut dans la semaine)
  const changementA = variante === 'B' && focus !== 'complet' ? exerciceDuBloc(p, autre, bloc, niveau, mode, ids, 0) : null;
  const changement = exerciceDuBloc(p, ids, bloc, niveau, mode, autre.concat(changementA ? changementA.ids : []), variante === 'B' ? 1 : 0);
  if (changement) ids = changement.ids;
  const gainage = GAINAGE[niveau][numero % GAINAGE[niveau].length].slice(0, court ? 1 : 2);
  const zone = { haut: 'haut du corps', bas: 'bas du corps', complet: 'corps entier' }[focus];
  let s: SeancePrevue;
  if (mode === 'poids') {
    const tours = court ? Math.min(3, TOURS_CIRCUIT[niveau]) : TOURS_CIRCUIT[niveau];
    s = {
      type: 'muscu', focus, variante, mode, court, intensite: 'intense',
      duree: court ? 35 : { debutant: 35, pratique: 45, habitue: 55 }[niveau],
      titre: `Circuit ${zone} ${variante}${court ? ' (court)' : ''} + gainage`,
      description: `Au poids du corps. ${tours} tours : enchaîne les exercices avec ${texteRepos(REPOS_CIRCUIT)} de pause, puis ${texteRepos(REPOS_TOUR)} de repos entre les tours.`,
      exercices: ids.map((id) => {
        const b = (adaptPoids[id] && adaptPoids[id].bonus) || 0; // +2 répétitions à chaque réussite
        const [bas, haut] = [[12, 15], [15, 18], [10, 12]][style]; // le style de la phase
        return { id, series: tours, reps: `${bas + b}–${haut + b}`, repos: REPOS_CIRCUIT };
      })
        .concat(gainage.map((id) => ({ id, series: tours, reps: '30 s', repos: REPOS_CIRCUIT })))
    };
  } else {
    s = {
      type: 'muscu', focus, variante, mode, court, intensite: 'intense', duree: court ? 40 : v.duree,
      titre: `Muscu ${zone} ${variante}${court ? ' (courte)' : ''} + gainage`,
      exercices: ids.map((id) => ({ id, series: v.series, reps: REPS_PHASE[niveau][style], repos: reposExercice(id, niveau, style, court) }))
        .concat(gainage.map((id) => ({ id, series: 2, reps: v.gainage, repos: REPOS_AUTRES })))
    };
  }
  if (options.pourquoi) s.pourquoi = options.pourquoi;
  if (STYLES_PHASE[style].texte) s.styleTexte = STYLES_PHASE[style].texte.replace('{n}', String(phase));
  if (mode === 'poids' && style === 2) s.description += ' Cette phase : descends lentement (3 s) à chaque répétition.';
  if (plusDur.length) s.progres = `Tu as progressé : ${plusDur.join(', ')}.`;
  if (changement) { s.nouveaute = `Nouveau pour 4 semaines : ${changement.texte}.`; s.remplacements = changement.remplacements; }
  return s;
}

// Haut du corps : au moins autant de tirages que de poussées (les épaules, surtout avec le padel).
// Les listes sont rangées pour que la version courte (3 premiers exercices) le respecte aussi.
function estPoussee(id: string): boolean { const e = EXERCICES[id] as Exercice; return e.mvt === 'pousser' || (e.mvt === 'epaules' && id !== 'elevations-laterales'); }
function estTirage(id: string): boolean { return EXERCICES[id]?.mvt === 'tirer'; }
function equilibreHaut(ids: string[]): boolean { return ids.filter(estTirage).length >= ids.filter(estPoussee).length; }

// Toutes les 4 semaines, 2 exercices de la séance changent, pour varier :
// même type de mouvement, adaptés au niveau et au lieu, pas déjà dans l'autre version (A ou B).
// Au bloc suivant, ce sont 2 autres exercices qui changent.
const NIVEAU_MAX: Record<NiveauSport, number> = { debutant: 1, pratique: 2, habitue: 3 };
function exerciceDuBloc(p: Profil, ids: string[], bloc: number, niveau: NiveauSport, mode: 'salle' | 'poids', autres: string[] = [], decalage = 0): { ids: string[]; texte: string; remplacements: Record<string, string> } | null {
  if (bloc <= 0 || !ids.length) return null;
  const lieux: LieuId[] = mode === 'poids' ? lieuxPoidsDuCorps(p) : ['salle'];
  const bloques = exercicesBloques(p);
  // Seulement les exercices faisables tels quels ici (pas un renvoi vers un autre exercice)
  const faisable = (e: Exercice) => e.lieux.some((l) => lieux.includes(l)) || lieux.some((l) => typeof e.equiv[l] === 'object');
  const nomDe = (id: string) => versionPourLieux(id, lieux)?.nom ?? null;
  const liste = ids.slice();
  const changes: string[] = [];
  const remplacements: Record<string, string> = {}; // nouvel exercice -> celui qu'il remplace (pour estimer sa charge)
  const positions = [...new Set([(bloc - 1) % ids.length, (bloc + 1) % ids.length])];
  for (const i of positions) {
    const noms = new Set(liste.concat(autres).map(nomDe));
    const ancien = EXERCICES[liste[i]] as Exercice;
    const choix = EXERCICES_LISTE.filter((e) => e.cat === ancien.cat && e.mvt === ancien.mvt && e.niveau <= NIVEAU_MAX[niveau]
      && faisable(e) && !liste.includes(e.id)
      && (ancien.cat !== 'haut' || equilibreHaut(liste.map((x, j) => (j === i ? e.id : x)))) && !autres.includes(e.id) && !bloques.has(e.id) && nomDe(e.id) && !noms.has(nomDe(e.id)));
    if (!choix.length) continue;
    const nouveau = choix[(Math.floor((bloc - 1) / ids.length) + decalage) % choix.length]; // A et B ne prennent pas le même
    changes.push(`${nomDe(nouveau.id)} à la place de ${nomDe(ancien.id)}`);
    remplacements[nouveau.id] = ancien.id;
    liste[i] = nouveau.id;
  }
  return changes.length ? { ids: liste, texte: changes.join(', '), remplacements } : null;
}

export function seanceCardio(sorte: string, r: ReglagesSport, semaine: number, phase = 1): SeancePrevue {
  const niveau = r.niveauCourse;
  const progression = Math.min(20, 5 * Math.floor(semaine / 2)); // +5 min toutes les 2 semaines, 20 au plus
  if (sorte === 'fractionne') {
    const modeles = {
      debutant: { bloc: '6 × (1 min rapide, 1 min 30 en marchant)', duree: 30, allure: 'fractionne' },
      pratique: { bloc: '8 × (1 min rapide, 1 min en trottinant)', duree: 35, allure: 'fractionne' },
      habitue: { bloc: '5 × (4 min à l’allure seuil, 1 min 30 en trottinant)', duree: 45, allure: 'seuil' }
    };
    // Une phase sur deux, un autre format de fractionné (pour éviter la lassitude)
    const autres = {
      debutant: { bloc: '8 × (45 s rapide, 1 min 15 en marchant)', duree: 30, allure: 'fractionne' },
      pratique: { bloc: '5 × (3 min rapide, 1 min 30 en trottinant)', duree: 40, allure: 'fractionne' },
      habitue: { bloc: '3 × (8 min à l’allure seuil, 2 min en trottinant)', duree: 50, allure: 'seuil' }
    };
    const m = (phase % 2 === 0 ? autres : modeles)[niveau];
    return {
      type: 'cardio', sorte, intensite: 'intense', duree: m.duree, titre: 'Fractionné', allureType: m.allure,
      description: `10 min d’échauffement en trottinant, puis ${m.bloc}, puis 5 min au calme.`,
      allureTexte: 'Phases rapides : essoufflé, mais capable de tenir toutes les répétitions.',
      exercices: [{ id: 'fractionne', duree: m.duree }]
    };
  }
  if (sorte === 'velo-fractionne' || sorte === 'rameur-fractionne') {
    const velo = sorte === 'velo-fractionne';
    return {
      type: 'cardio', sorte, intensite: 'intense', duree: velo ? 35 : 30, titre: velo ? 'Fractionné à vélo' : 'Fractionné au rameur',
      description: velo
        ? (phase % 2 === 0 ? '10 min d’échauffement, puis 4 × (3 min fort, 2 min facile), puis 5 min au calme.' : '10 min d’échauffement, puis 8 × (1 min fort, 1 min facile), puis 5 min au calme.')
        : (phase % 2 === 0 ? '8 min d’échauffement, puis 10 × (30 s très fort, 1 min facile), puis 5 min au calme.' : '8 min d’échauffement, puis 6 × (2 min fort, 1 min facile), puis 5 min au calme.'),
      allureTexte: 'Phases fortes : essoufflé, mais capable de tenir toutes les répétitions.',
      exercices: [{ id: velo ? 'velo' : 'rameur', duree: velo ? 35 : 30 }]
    };
  }
  if (sorte === 'velo' || sorte === 'rameur') {
    const velo = sorte === 'velo';
    const duree = (velo ? { debutant: 35, pratique: 45, habitue: 60 } : { debutant: 20, pratique: 30, habitue: 40 })[niveau] + progression;
    return {
      type: 'cardio', sorte, intensite: 'modere', duree, titre: velo ? 'Vélo facile' : 'Rameur facile',
      description: `${duree} min à allure facile, cadence régulière : tu peux parler en phrases complètes.`,
      exercices: [{ id: velo ? 'velo' : 'rameur', duree }]
    };
  }
  if (sorte === 'agilite') {
    return {
      type: 'cardio', sorte, intensite: 'intense', duree: 30, titre: 'Vitesse et appuis (padel)',
      description: '10 min d’échauffement, puis 5 tours : 30 s de déplacements, 30 s de corde à sauter, 10 burpees, 1 min de récupération.',
      exercices: [{ id: 'deplacements-padel', duree: 10 }, { id: 'corde', duree: 5 }, { id: 'burpees', duree: 5 }]
    };
  }
  const base = { debutant: 25, pratique: 35, habitue: 45 }[niveau] + progression;
  const longue = sorte === 'longue';
  const duree = longue ? Math.round(base * 1.4) : base;
  return {
    type: 'cardio', sorte, intensite: 'modere', duree, allureType: 'facile',
    titre: longue ? 'Footing long facile' : 'Footing facile',
    description: niveau === 'debutant'
      ? `${duree} min en alternant 3 min de course et 1 min de marche, à allure facile.`
      : `${duree} min à allure facile, régulière.`,
    allureTexte: 'Allure facile : tu peux parler en phrases complètes.',
    exercices: [{ id: 'footing', duree }]
  };
}

export function seanceLegere(recup: boolean, numero: number, r: ReglagesSport, pref: Preferences): SeancePrevue {
  // Une rotation des exercices de mobilité, pour varier d'une séance à l'autre
  const peu = pref.mobilite === 'pasTrop';
  const nb = peu ? 3 : pref.mobilite === 'aime' ? 6 : 5;
  const ids = Array.from({ length: nb }, (_, i) => MOBILITE[(numero * 3 + i) % MOBILITE.length]);
  const mobilite: LigneExercice[] = ids.map((id) => ({ id, series: peu ? 1 : 2, reps: EXERCICES[id]?.mvt === 'etirement' ? '30 s par côté' : '45 s' }));
  const pourquoi = peu ? '10 min de mobilité gardées, l’essentiel : elles évitent les raideurs et protègent tes genoux et ton dos.' : null;
  if (recup) {
    return { type: 'recup', intensite: 'leger', duree: peu ? 15 : 20, titre: 'Récupération', description: 'Mobilité et étirements doux, sans forcer.', exercices: mobilite, ...(pourquoi ? { pourquoi } : {}) };
  }
  const doux = r.niveauCourse === 'debutant' ? 'Marche rapide' : 'Footing très doux';
  return {
    type: 'leger', intensite: 'leger', duree: peu ? 30 : 35, titre: pref.mobilite === 'aime' ? 'Séance légère et mobilité' : 'Séance légère',
    description: `${doux} 20 min, puis mobilité.`,
    exercices: [{ id: 'marche-active', duree: 20 }, ...mobilite.slice(0, peu ? 3 : nb - 1)],
    ...(pourquoi ? { pourquoi } : {})
  };
}

export function seanceTest(besoin: BesoinTest): SeancePrevue {
  const { footing, exercices } = besoin;
  const apprentissage = besoin.variante === 'apprentissage';
  return {
    type: 'test', variante: besoin.variante, intensite: 'test',
    duree: (footing ? 35 : 0) + (exercices.length ? 10 + 10 * exercices.length : 0),
    titre: footing && exercices.length ? 'Séance test' : footing ? 'Séance test : footing' : 'Séance test : tes charges',
    footing,
    exercices: exercices.map((id) => ({ id, series: apprentissage ? 2 : 1, reps: apprentissage ? '10' : '8' }))
  };
}
