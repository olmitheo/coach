// ============================================================
// sport.js : la semaine de sport construite par l'appli
// ============================================================
// Les réglages (profil.sportReglages) : séances par semaine, matériel, niveaux, exercices bloqués.
// Les tournois de padel : etat.tournois (liste de dates).
// Le prévu : etat.plansSport[lundi].jours[date] ; le réel : etat.seances (ce qui a vraiment été fait).
// C'est toujours le réel qui compte pour les statistiques et les allures.

const NIVEAUX_SPORT = {
  debutant: { nom: 'Débutant', detail: 'Exercices simples et guidés, explications détaillées' },
  pratique: { nom: 'J’ai déjà pratiqué', detail: 'Exercices classiques' },
  habitue: { nom: 'Habitué', detail: 'Exercices plus techniques, plus de volume' }
};

const TYPES_REELS = {
  footing: { nom: 'Footing', course: true },
  fractionne: { nom: 'Fractionné', course: true },
  velo: { nom: 'Vélo' },
  muscu: { nom: 'Muscu' },
  padel: { nom: 'Padel' },
  mobilite: { nom: 'Mobilité, étirements' },
  autre: { nom: 'Autre' }
};

const RESSENTIS = { facile: 'Facile', correct: 'Correct', difficile: 'Difficile' };

function reglagesSport() {
  const p = etat.profil;
  return p && p.sportReglages ? p.sportReglages : null;
}

// ----- Petits outils de dates -----
function joursDeLaSemaine(lundi) { return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i)); }
function estTournoi(date) { return (etat.tournois || []).includes(date); }
function semaineDepuisDebut(lundi) {
  const r = reglagesSport();
  const debut = r && r.debut ? lundiDe(r.debut) : lundi;
  return Math.max(0, Math.floor(ecartEnJours(debut, lundi) / 7)); // 0 = première semaine
}

// ----- Le réel -----
function seancesDuJour(date) { return (etat.seances || []).filter((s) => s.date === date); }
function seanceRealisee(s) { return s.statut !== 'pas-faite'; }

// Allure en secondes par km, à partir de la durée (min) et de la distance (km)
function allureDe(dureeMin, distanceKm) { return dureeMin && distanceKm ? (dureeMin * 60) / distanceKm : null; }
function texteAllure(secParKm) {
  if (!secParKm) return '';
  const m = Math.floor(secParKm / 60);
  const s = Math.round(secParKm % 60);
  return s === 60 ? `${m + 1}:00 / km` : `${m}:${String(s).padStart(2, '0')} / km`;
}
// « 5:30 » ou « 5'30 » → secondes par km
function lireAllure(texte) {
  const m = String(texte || '').trim().match(/^(\d{1,2})\s*[:'’h]\s*(\d{1,2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Les résultats du dernier test : allure de référence, charges et répétitions de départ
function referenceSport() {
  const tests = (etat.seances || []).filter((s) => s.resultats && seanceRealisee(s)).sort((a, b) => a.date.localeCompare(b.date));
  const ref = { allure: null, charges: {}, reps: {}, testFait: tests.length > 0, chargesTrouvees: false };
  tests.forEach((t) => {
    const r = t.resultats;
    if (r.distance) ref.allure = allureDe(20, r.distance);
    Object.entries(r.charges || {}).forEach(([id, kg]) => { if (kg) { ref.charges[id] = kg; ref.chargesTrouvees = true; } });
    Object.entries(r.reps || {}).forEach(([id, n]) => { if (n) ref.reps[id] = n; });
  });
  return ref;
}

// ----- La charge d'une séance (pour ne pas solliciter les mêmes muscles deux jours de suite) -----
function chargeSeance(s) {
  const vide = { jambes: false, haut: false, intense: false, padel: false };
  if (!s || s.type === 'repos') return vide;
  if (s.statut === 'pas-faite') return vide;
  const t = s.type;
  if (t === 'padel') return { jambes: true, haut: false, intense: true, padel: true };
  if (t === 'test') return { jambes: true, haut: true, intense: true, padel: false };
  if (t === 'muscu') {
    const zone = s.focus || s.zone || 'complet';
    return { jambes: zone !== 'haut', haut: zone !== 'bas', intense: true, padel: false };
  }
  if (t === 'cardio' || t === 'fractionne' || t === 'agilite') return { jambes: true, haut: false, intense: true, padel: false };
  if (t === 'footing') return { jambes: true, haut: false, intense: (s.duree || 0) >= 30, padel: false };
  if (t === 'velo') return { jambes: true, haut: false, intense: (s.duree || 0) >= 40, padel: false };
  if (t === 'autre') return { jambes: false, haut: false, intense: (s.duree || 0) >= 45, padel: false };
  return vide; // leger, recup, mobilite
}
function chargeJour(date) {
  const reel = seancesDuJour(date).filter(seanceRealisee);
  if (seancesDuJour(date).length) {
    return reel.map(chargeSeance).reduce((a, c) => ({
      jambes: a.jambes || c.jambes, haut: a.haut || c.haut, intense: a.intense || c.intense, padel: a.padel || c.padel
    }), chargeSeance(null));
  }
  // Rien de noté : on suppose que le prévu a été fait (prudent pour la fatigue)
  const plan = etat.plansSport && etat.plansSport[lundiDe(date)];
  return chargeSeance(plan && plan.jours[date]);
}

// ----- Construire les séances -----
const VOLUME_MUSCU = {
  debutant: { series: 2, reps: '12', repos: 90, gainage: '30 s', duree: 40 },
  pratique: { series: 3, reps: '8 à 10', repos: 120, gainage: '45 s', duree: 55 },
  habitue: { series: 4, reps: '6 à 8', repos: 150, gainage: '60 s', duree: 70 }
};
const MODELES_MUSCU = {
  haut: {
    debutant: ['chest-press', 'tirage-vertical', 'rowing-machine', 'elevations-laterales', 'planche'],
    pratique: ['developpe-couche', 'rowing-haltere', 'developpe-militaire', 'tirage-vertical', 'face-pull', 'curl'],
    habitue: ['developpe-couche', 'tractions', 'developpe-incline', 'rowing-haltere', 'dips', 'face-pull']
  },
  bas: {
    debutant: ['presse', 'leg-curl', 'montees-banc', 'mollets', 'dead-bug'],
    pratique: ['squat-barre', 'sdt-roumain', 'fentes-marchees', 'leg-curl', 'mollets', 'planche-laterale'],
    habitue: ['squat-barre', 'sdt-roumain', 'squat-bulgare', 'hip-thrust', 'fentes-laterales', 'pallof']
  }
};
const MOBILITE = ['livre-ouvert', 'hanche-9090', 'chat-vache', 'mobilite-epaule', 'etirement-psoas', 'etirement-ischios', 'etirement-mollets', 'etirement-pectoraux'];

function seanceMuscu(focus, r, numero) {
  const niveau = r.niveauMuscu;
  const v = VOLUME_MUSCU[niveau];
  let ids = MODELES_MUSCU[focus][niveau].slice();
  // Objectif padel / performance : appuis latéraux et gainage en rotation
  if (etat.profil.objectif === 'performance' && focus === 'bas' && !ids.includes('fentes-laterales')) ids[ids.length - 1] = 'fentes-laterales';
  return {
    type: 'muscu', focus, intensite: 'intense', duree: v.duree,
    titre: `Muscu ${focus === 'haut' ? 'haut du corps' : 'bas du corps et gainage'}`,
    exercices: ids.map((id) => ({ id, series: v.series, reps: EXERCICES[id].cat === 'gainage' ? v.gainage : v.reps, repos: v.repos }))
  };
}

function seanceCardio(sorte, r, semaine, ref) {
  const niveau = r.niveauCourse;
  const progression = Math.min(20, 5 * Math.floor(semaine / 2)); // +5 min toutes les 2 semaines, 20 au plus
  const allure = (ecart) => (ref.allure ? texteAllure(ref.allure + ecart) : null);
  if (sorte === 'fractionne') {
    const modeles = {
      debutant: { bloc: '6 × (1 min rapide, 1 min 30 en marchant)', duree: 30, ecart: -10 },
      pratique: { bloc: '8 × (1 min rapide, 1 min en trottinant)', duree: 35, ecart: -25 },
      habitue: { bloc: '6 × (3 min rapide, 1 min 30 en trottinant)', duree: 45, ecart: -15 }
    };
    const m = modeles[niveau];
    return {
      type: 'cardio', sorte, intensite: 'intense', duree: m.duree, titre: 'Fractionné',
      description: `10 min d’échauffement en trottinant, puis ${m.bloc}, puis 5 min au calme.`,
      allure: allure(m.ecart), allureTexte: ref.allure ? 'Phases rapides' : 'Phases rapides : essoufflé, mais capable de tenir toutes les répétitions.',
      exercices: [{ id: 'fractionne', duree: m.duree }]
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
    type: 'cardio', sorte: 'footing', intensite: 'intense', duree,
    titre: longue ? 'Sortie longue' : 'Footing',
    description: niveau === 'debutant'
      ? `${duree} min en alternant 3 min de course et 1 min de marche, à allure facile.`
      : `${duree} min à allure facile, régulière.`,
    allure: allure({ debutant: 75, pratique: 60, habitue: 50 }[niveau]),
    allureTexte: 'Allure facile : tu peux parler en phrases complètes.',
    exercices: [{ id: 'footing', duree }]
  };
}

function seanceLegere(recup, numero, r) {
  // Une rotation des exercices de mobilité, pour varier d'une séance à l'autre
  const ids = Array.from({ length: 5 }, (_, i) => MOBILITE[(numero * 3 + i) % MOBILITE.length]);
  const mobilite = ids.map((id) => ({ id, series: 2, reps: EXERCICES[id].mvt === 'etirement' ? '30 s par côté' : '45 s' }));
  if (recup) {
    return { type: 'recup', intensite: 'leger', duree: 20, titre: 'Récupération', description: 'Mobilité et étirements doux, sans forcer.', exercices: mobilite };
  }
  const doux = r.niveauCourse === 'debutant' ? 'Marche rapide' : 'Footing très doux';
  return {
    type: 'leger', intensite: 'leger', duree: 35, titre: 'Séance légère',
    description: `${doux} 20 min, puis mobilité.`,
    exercices: [{ id: 'marche-active', duree: 20 }].concat(mobilite.slice(0, 4))
  };
}

function seanceTest(r, variante) {
  const debutant = r.niveauMuscu === 'debutant';
  const salle = lieuxDisponibles().includes('salle');
  let muscu;
  if (debutant) muscu = ['chest-press', 'presse', 'rowing-machine', 'leg-curl'];
  else muscu = salle ? ['developpe-couche', 'squat-barre', 'rowing-haltere', 'sdt-roumain'] : ['pompes', 'squat-barre', 'rowing-table', 'planche'];
  const chargesSeulement = variante === 'charges';
  return {
    type: 'test', variante: variante || (debutant ? 'apprentissage' : 'complet'), intensite: 'intense', duree: chargesSeulement ? 50 : 70,
    titre: chargesSeulement ? 'Séance test : tes charges' : 'Séance test',
    footing: !chargesSeulement,
    exercices: muscu.map((id) => ({ id, series: debutant && !chargesSeulement ? 2 : 1, reps: debutant && !chargesSeulement ? '10' : (EXERCICES[id].cat === 'gainage' ? 'max' : '8') }))
  };
}

// Préférences des séances intenses selon l'objectif (les premières sont prioritaires)
const PREFERENCES_SPORT = {
  perte: ['muscu', 'footing', 'muscu', 'fractionne', 'muscu', 'footing'],
  masse: ['muscu', 'muscu', 'footing', 'muscu', 'muscu', 'fractionne'],
  endurance: ['fractionne', 'muscu', 'longue', 'footing', 'muscu', 'footing'],
  evenement: ['fractionne', 'muscu', 'longue', 'footing', 'muscu', 'footing'],
  performance: ['muscu', 'agilite', 'muscu', 'fractionne', 'muscu', 'footing'],
  autre: ['muscu', 'footing', 'muscu', 'fractionne', 'muscu', 'footing']
};

// Construit (ou reconstruit) la semaine à partir du jour « depuis ».
// Les jours d'avant ne changent pas : on tient compte de ce qui y a vraiment été fait.
function planifierSemaine(lundi, depuis = lundi) {
  const r = reglagesSport();
  if (!r) return;
  etat.plansSport = etat.plansSport || {};
  const plan = etat.plansSport[lundi] || (etat.plansSport[lundi] = { jours: {} });
  const jours = joursDeLaSemaine(lundi);
  const debut = depuis < lundi ? lundi : depuis;
  const semaine = semaineDepuisDebut(lundi);
  const ref = referenceSport();
  const n = Math.max(1, Math.min(7, r.seances));
  const legeres = n >= 6 ? 2 : n >= 4 ? 1 : 0;
  const intenses = n - legeres;

  // Ce qui est déjà fait cette semaine, avant « debut »
  let faites = 0, intensesFaites = 0;
  const prefs = (PREFERENCES_SPORT[etat.profil.objectif] || PREFERENCES_SPORT.autre).slice();
  const retirerPref = (sorte) => { const i = prefs.indexOf(sorte); if (i >= 0) prefs.splice(i, 1); };
  let focusFaits = { haut: 0, bas: 0 };
  jours.filter((d) => d < debut).forEach((d) => {
    const reel = seancesDuJour(d).filter(seanceRealisee);
    const source = seancesDuJour(d).length ? reel : (plan.jours[d] && plan.jours[d].type !== 'repos' ? [plan.jours[d]] : []);
    if (!source.length) return;
    faites += 1;
    const c = source.map(chargeSeance);
    if (c.some((x) => x.intense)) intensesFaites += 1;
    source.forEach((s) => {
      if (s.type === 'muscu') { retirerPref('muscu'); focusFaits[s.focus || s.zone || 'haut'] = (focusFaits[s.focus || s.zone || 'haut'] || 0) + 1; }
      if (s.type === 'cardio') retirerPref(s.sorte);
      if (['footing', 'fractionne'].includes(s.type)) retirerPref(s.type);
    });
  });

  // Séance test : la première semaine (puis jusqu'à ce qu'elle soit faite) ;
  // pour un débutant en muscu, les vraies charges se cherchent en semaine 3.
  const testPrevuAvant = jours.some((d) => d < debut && plan.jours[d] && plan.jours[d].type === 'test');
  let testAPlacer = !ref.testFait && !testPrevuAvant ? 'test' : null;
  if (!testAPlacer && r.niveauMuscu === 'debutant' && semaine >= 2 && !ref.chargesTrouvees && !testPrevuAvant) testAPlacer = 'charges';

  let prev = chargeJour(ajouterJours(debut, -1));
  let prev2 = chargeJour(ajouterJours(debut, -2));
  let restantesIntenses = Math.max(0, intenses - intensesFaites);
  let restantes = Math.max(0, n - faites);
  let numero = semaine * 7;

  jours.filter((d) => d >= debut).forEach((d, i, liste) => {
    numero += 1;
    const tournoisAVenir = liste.slice(i).filter(estTournoi).length;
    const veille = estTournoi(ajouterJours(d, 1));
    const lendemain = estTournoi(ajouterJours(d, -1)) || prev.padel;
    const joursRestants = liste.length - i;
    let s;

    if (estTournoi(d)) {
      s = { type: 'padel', intensite: 'intense', titre: 'Tournoi de padel', description: 'Compte comme une séance intense. Échauffe-toi 10 min avant le premier match et bois régulièrement.' };
    } else if (lendemain) {
      s = seanceLegere(true, numero, r); // lendemain de tournoi : récupération
    } else {
      const intensesHorsTournoi = restantesIntenses - tournoisAVenir;
      // Deux jours intenses d'affilée qui ont tous les deux sollicité les jambes : on souffle
      const fatigue = prev.intense && prev2.intense && prev.jambes && prev2.jambes;
      const doit = intensesHorsTournoi >= joursRestants - tournoisAVenir;
      if (intensesHorsTournoi > 0 && (!fatigue || doit)) {
        // Séance test en priorité, si les jambes sont fraîches et que ce n'est pas la veille d'un tournoi
        if (testAPlacer && !prev.jambes && !veille && !(testAPlacer === 'test' && prev.haut)) {
          s = seanceTest(r, testAPlacer === 'charges' ? 'charges' : null);
          testAPlacer = null;
        } else {
          for (const sorte of prefs) {
            if (sorte === 'muscu') {
              const focus = ['bas', 'haut'].sort((a, b) => (focusFaits[a] || 0) - (focusFaits[b] || 0))
                .find((f) => (f === 'bas' ? !prev.jambes && !veille : !prev.haut));
              if (focus) { s = seanceMuscu(focus, r, numero); focusFaits[focus] = (focusFaits[focus] || 0) + 1; }
            } else if (!prev.jambes && !veille) {
              s = seanceCardio(sorte, r, semaine, ref);
            }
            if (s) { retirerPref(sorte); break; }
          }
        }
      }
      if (!s) s = restantes > 0 ? seanceLegere(false, numero, r) : { type: 'repos', intensite: 'repos', titre: 'Repos', description: 'Journée sans séance.' };
    }

    if (s.type !== 'repos') restantes -= 1;
    if (chargeSeance(s).intense) restantesIntenses -= 1;
    s.id = `plan-${d}`;
    plan.jours[d] = s;
    prev2 = prev;
    prev = chargeSeance(s);
  });
  plan.genere = cleDuJour();
}

// Après un changement (réel noté, tournoi, réglages) : on réorganise le reste de la semaine.
// Aujourd'hui est reconstruit seulement s'il n'y a encore rien de noté.
function reorganiser(lundi = lundiDe(cleDuJour())) {
  const auj = cleDuJour();
  if (ajouterJours(lundi, 6) < auj) return; // semaine passée : on n'y touche pas
  const planExiste = etat.plansSport && etat.plansSport[lundi] && etat.plansSport[lundi].jours[auj];
  const depuis = lundi > auj ? lundi : (seancesDuJour(auj).length && planExiste ? ajouterJours(auj, 1) : auj);
  if (depuis > ajouterJours(lundi, 6)) return;
  planifierSemaine(lundi, depuis);
  // Les semaines suivantes déjà construites dépendent de celle-ci : on les refera à l'affichage
  Object.keys(etat.plansSport || {}).filter((l) => l > lundi).forEach((l) => { delete etat.plansSport[l]; });
}

// Le plan d'une semaine (construit s'il n'existe pas encore)
function planDeLaSemaine(lundi) {
  if (!reglagesSport()) return null;
  const auj = cleDuJour();
  if (!etat.plansSport || !etat.plansSport[lundi]) {
    if (ajouterJours(lundi, 6) < auj) return { jours: {} }; // semaine passée sans plan
    planifierSemaine(lundi, lundi > auj ? lundi : auj);
    sauver();
  }
  return etat.plansSport[lundi];
}

// ----- Charge conseillée à partir du test -----
function chargeConseillee(idBase, reps, version) {
  if (!version || version.lieu !== 'salle' || version.id !== idBase) return null;
  const ref = referenceSport();
  const kg = ref.charges[idBase];
  if (!kg) return null;
  const coef = reps === '12' ? 0.9 : reps === '6 à 8' ? 1.05 : reps === '8' ? 1 : 0.95;
  return Math.max(2.5, Math.round((kg * coef) / 2.5) * 2.5);
}

// ----- Passer au niveau supérieur -----
// Quand les séances d'une discipline sont notées « faciles » plusieurs semaines de suite
// (3 semaines, au moins 2 séances faciles par semaine, aucune difficile), on le propose.
function propositionNiveau() {
  const r = reglagesSport();
  if (!r) return null;
  const lundi = lundiDe(cleDuJour());
  for (const discipline of ['muscu', 'course']) {
    const cle = discipline === 'muscu' ? 'niveauMuscu' : 'niveauCourse';
    if (r[cle] === 'habitue') continue;
    const vue = r.propositionVue && r.propositionVue[discipline];
    if (vue && ecartEnJours(vue, cleDuJour()) < 14) continue;
    const ok = [1, 2, 3].every((k) => {
      const l = ajouterJours(lundi, -7 * k);
      const liste = (etat.seances || []).filter((s) => s.date >= l && s.date <= ajouterJours(l, 6) && seanceRealisee(s)
        && (discipline === 'muscu' ? ['muscu', 'test'].includes(s.type) : (TYPES_REELS[s.type] || {}).course || s.type === 'cardio'));
      return liste.filter((s) => s.ressenti === 'facile').length >= 2 && !liste.some((s) => s.ressenti === 'difficile');
    });
    if (ok) return { discipline, cle, actuel: r[cle], suivant: r[cle] === 'debutant' ? 'pratique' : 'habitue' };
  }
  return null;
}
