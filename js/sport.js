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
  rameur: { nom: 'Rameur' },
  muscu: { nom: 'Muscu' },
  padel: { nom: 'Padel' },
  mobilite: { nom: 'Mobilité, étirements' },
  marche: { nom: 'Marche' },
  autre: { nom: 'Autre' }
};

const RESSENTIS = { facile: 'Facile', correct: 'Normal', difficile: 'Dur' }; // clés gardées pour l'historique

// ----- Préférences d'entraînement -----
const TYPES_PREF = {
  course: 'Course',
  fractionne: 'Fractionné',
  velo: 'Vélo',
  rameur: 'Rameur',
  salle: 'Muscu en salle',
  poids: 'Muscu au poids du corps',
  mobilite: 'Mobilité et étirements'
};
const NIVEAUX_PREF = { aime: 'J’aime', ok: 'Ça me va', pasTrop: 'J’aime pas trop' };
const NOTE_PREF = { aime: 2, ok: 1, pasTrop: 0 };

function preferencesSport() {
  const p = (etat.profil && etat.profil.preferencesSport) || {};
  return Object.fromEntries(Object.keys(TYPES_PREF).map((c) => [c, NOTE_PREF[p[c]] !== undefined ? p[c] : 'ok']));
}
// Muscu en salle, ou circuit au poids du corps si la salle plaît moins (ou s'il n'y en a pas)
function modeMuscu(pref = preferencesSport()) {
  return lieuxDisponibles().includes('salle') && NOTE_PREF[pref.salle] >= NOTE_PREF[pref.poids] ? 'salle' : 'poids';
}
// Le cardio facile : course, vélo ou rameur, le plus aimé (la course à égalité)
function sportFacile(pref = preferencesSport()) {
  const lieux = lieuxDisponibles();
  const possibles = ['course', 'velo', 'rameur'].filter((c) => c !== 'rameur' || lieux.includes('salle'));
  return possibles.reduce((a, c) => (NOTE_PREF[pref[c]] > NOTE_PREF[pref[a]] ? c : a), 'course');
}
// Le cardio intense : fractionné en course, sinon à vélo ou au rameur s'ils plaisent davantage
function sportDur(pref = preferencesSport()) {
  if (pref.fractionne !== 'pasTrop') return 'fractionne';
  const lieux = lieuxDisponibles();
  const autres = ['velo', 'rameur'].filter((c) => (c !== 'rameur' || lieux.includes('salle')) && pref[c] !== 'pasTrop');
  return autres.sort((a, b) => NOTE_PREF[pref[b]] - NOTE_PREF[pref[a]])[0] || 'fractionne';
}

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
// Les vraies séances d'un jour. Une marche (ou une petite activité) enregistrée par Whoop n'en est pas une :
// elle est rangée à part, dans les « activités du jour », et ne change rien à la semaine.
function seancesDuJour(date) { return (etat.seances || []).filter((s) => s.date === date && !estActivite(s)); }
function activitesDuJour(date) { return (etat.seances || []).filter((s) => s.date === date && estActivite(s)); }
function estActivite(s) { return s.source === 'whoop' && !!s.whoop && activiteLegereWhoop(s.whoop.sport); }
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

// « 25:30 » ou « 1:02:30 » → secondes
function lireDuree(texte) {
  const m = String(texte || '').trim().match(/^(?:(\d{1,2})\s*[:h]\s*)?(\d{1,2})\s*[:'’]\s*(\d{1,2})$/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}
function texteDuree(sec) {
  if (!sec) return '';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  const deux = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${deux(m)}:${deux(s)}` : `${m}:${deux(s)}`;
}

// ============================================================
// Les références : allures de course et charges de muscu
// ============================================================
// Elles viennent du profil (« Tu connais déjà tes références ? »), de la séance test,
// et se mettent à jour toutes seules avec ce qui est noté dans les séances.
// C'est toujours la donnée la plus récente qui compte.

// Les exercices principaux qu'on peut renseigner dans le profil
const EXERCICES_REFERENCE = ['developpe-couche', 'squat-barre', 'rowing-haltere', 'tirage-vertical', 'developpe-militaire', 'sdt-roumain'];
// Ceux que la séance test mesure en salle
const TEST_MUSCU = {
  debutant: ['chest-press', 'presse', 'rowing-machine', 'leg-curl'],
  autre: ['developpe-couche', 'squat-barre', 'rowing-haltere', 'sdt-roumain']
};

// Force estimée sur une répétition (formule d'Epley) ; rir = répétitions gardées en réserve
function unRM(kg, reps, rir = 0) { return kg * (1 + (reps + rir) / 30); }
// Les trois allures à partir de l'allure sur 5 km (secondes par km)
function alluresDepuis5km(p5, facile) {
  return { facile: facile || p5 * 1.25, seuil: p5 * 1.05, fractionne: p5 * 0.98 };
}

function referencesSport() {
  const r = reglagesSport();
  if (r && !r.references) r.references = { course: {}, muscu: {} };
  return r ? r.references : { course: {}, muscu: {} };
}

// Les références, avec l'adaptation : les allures s'ajustent selon tes ressentis
function referenceSport() {
  const ref = referenceSportBrute();
  if (ref.allures) {
    const a = adaptation().course;
    ref.allures = { ...ref.allures, facile: ref.allures.facile + a.facile, seuil: ref.allures.seuil + a.fractionne, fractionne: ref.allures.fractionne + a.fractionne };
    ref.ajustements = a;
  }
  return ref;
}

function referenceSportBrute() {
  const refs = referencesSport();
  const c = refs.course || {};
  const tests = (etat.seances || []).filter((s) => s.type === 'test' && s.resultats && seanceRealisee(s))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Course : l'allure sur 5 km la plus récente (temps sur 5 km, sur 10 km, ou séance test)
  const candidats = [];
  // Le temps sur 5 km d'abord ; sinon le 10 km (couru environ 4 % plus lentement)
  if (c.temps5) candidats.push({ date: c.date5 || '', p5: c.temps5 / 5 });
  else if (c.temps10) candidats.push({ date: c.date10 || '', p5: c.temps10 / 10 / 1.0425 });
  tests.forEach((t) => { if (t.resultats.distance) candidats.push({ date: t.date, p5: allureDe(20, t.resultats.distance) / 1.05 }); });
  candidats.sort((a, b) => a.date.localeCompare(b.date));
  let p5 = candidats.length ? candidats[candidats.length - 1].p5 : null;
  if (!p5 && c.facile) p5 = c.facile / 1.25; // seulement l'allure facile : on en déduit le reste
  const allures = p5 ? alluresDepuis5km(p5, c.facile) : null;

  // Muscu : la force estimée la plus récente pour chaque exercice
  const e1rm = {}, dates = {};
  const prendre = (id, valeur, date) => { if (!(id in dates) || date >= dates[id]) { e1rm[id] = valeur; dates[id] = date; } };
  // Au test, la charge est soulevée 8 fois avec 2 répétitions en réserve
  tests.forEach((t) => Object.entries(t.resultats.charges || {}).forEach(([id, kg]) => { if (kg) prendre(id, unRM(kg, 8, 2), t.date); }));
  Object.entries(refs.muscu || {}).forEach(([id, m]) => {
    if (m && m.rm) prendre(id, m.rm, m.date || '');
    else if (m && m.kg && m.reps) prendre(id, unRM(m.kg, m.reps, m.rir || 0), m.date || '');
  });

  return {
    allures, e1rm, datesE1rm: dates,
    testFait: tests.length > 0,
    dernierTest: tests.length ? tests[tests.length - 1].date : null,
    apprentissageFait: tests.some((t) => t.variante === 'apprentissage' || t.resultats.chargesApprentissage),
    chargesTrouvees: Object.keys(e1rm).length > 0
  };
}

// Ce que la séance test doit mesurer (null : pas de séance test)
function besoinTest(semaine) {
  const r = reglagesSport();
  const ref = referenceSport();
  const salle = lieuxDisponibles().includes('salle') && modeMuscu() === 'salle';
  const course = !ref.allures;
  const debutant = r.niveauMuscu === 'debutant';
  let besoin = null;
  if (debutant && !ref.chargesTrouvees) {
    // Débutant : d'abord apprendre les mouvements avec des charges légères, les vraies charges en semaine 3
    if (!ref.testFait) besoin = { variante: 'apprentissage', footing: course, exercices: salle ? TEST_MUSCU.debutant : [] };
    else if (ref.apprentissageFait && semaine >= 2 && salle) besoin = { variante: 'charges', footing: false, exercices: TEST_MUSCU.debutant };
  } else {
    const liste = salle ? TEST_MUSCU[debutant ? 'debutant' : 'autre'] : [];
    const muscu = liste.filter((id) => !ref.e1rm[id]);
    // Une séance test déjà faite depuis la dernière modification des références : on ne la redemande pas
    const dejaFaite = ref.dernierTest && ref.dernierTest >= (r.referencesDate || '');
    if ((course || muscu.length) && !dejaFaite) besoin = { variante: 'complet', footing: course, exercices: muscu };
  }
  return besoin && (besoin.footing || besoin.exercices.length) ? besoin : null;
}

// Mise à jour automatique avec ce qui est noté dans les séances
function majReferencesDepuis(seance) {
  const r = reglagesSport();
  if (!r || !seanceRealisee(seance)) return;
  const refs = referencesSport();
  refs.course = refs.course || {};
  refs.muscu = refs.muscu || {};
  // Un footing noté avec son allure : l'allure facile s'ajuste doucement
  // (on ignore une allure très différente : course rapide, marche…)
  if (seance.type === 'footing' && seance.allure && (seance.duree || 0) >= 20) {
    const ancienne = refs.course.facile || ((referenceSport().allures || {}).facile);
    if (!ancienne) refs.course.facile = Math.round(seance.allure);
    else if (Math.abs(seance.allure - ancienne) / ancienne < 0.15) refs.course.facile = Math.round(ancienne * 0.7 + seance.allure * 0.3);
  }
  // Des charges notées : elles deviennent la référence (séries faites avec 2 répétitions en réserve)
  Object.entries(seance.charges || {}).forEach(([id, ch]) => {
    if (ch && ch.kg && ch.reps) refs.muscu[id] = { kg: ch.kg, reps: ch.reps, rir: 2, date: seance.date, source: 'seance' };
  });
}


// ----- La charge d'une séance (pour respecter les 48 h entre deux séances dures du même groupe) -----
// jambesDur / hautDur : séance intense pour ce groupe ; course : on a couru (jambes à ménager le lendemain)
function chargeSeance(s) {
  const c = { jambesDur: false, hautDur: false, course: false };
  if (!s || s.type === 'repos' || s.statut === 'pas-faite') return c;
  const t = s.type;
  if (t === 'padel') c.jambesDur = true;
  if (t === 'muscu') {
    const zone = s.focus || s.zone || 'complet';
    if (zone !== 'haut') c.jambesDur = true;
    if (zone !== 'bas') c.hautDur = true;
  }
  if (t === 'cardio') {
    c.course = true; // course, vélo, rameur : les jambes ont travaillé
    if (/fractionne|agilite/.test(s.sorte)) c.jambesDur = true;
  }
  if (t === 'fractionne') { c.course = true; c.jambesDur = true; }
  if (['footing', 'velo', 'rameur'].includes(t)) c.course = true;
  return c; // test, léger, récupération, mobilité, autre : rien qui bloque le lendemain
}
function estDure(c) { return c.jambesDur || c.hautDur; }
function chargeJour(date) {
  return seancesQuiComptent(date).map(chargeSeance).reduce((a, c) => ({
    jambesDur: a.jambesDur || c.jambesDur, hautDur: a.hautDur || c.hautDur, course: a.course || c.course
  }), chargeSeance(null));
}
// Ce qui compte pour un jour : le réel s'il est noté, sinon le prévu (on suppose qu'il a été fait).
// Aujourd'hui, une séance en plus (une marche…) ne remplace pas la séance prévue : elle reste à faire.
function seancesQuiComptent(date) {
  const notees = seancesDuJour(date);
  const plan = etat.plansSport && etat.plansSport[lundiDe(date)];
  const prevu = plan && plan.jours[date] ? [plan.jours[date]] : [];
  if (!notees.length) return prevu;
  const enAttente = date === cleDuJour() && !notees.some((s) => s.statut !== 'ajoutee');
  return notees.filter(seanceRealisee).concat(enAttente ? prevu : []);
}
// Une marche ou un peu de mobilité en plus ne prend pas la place d'une séance de la semaine
function compteCommeSeance(s) {
  return elementsDe(s).length > 0 && !(s.statut === 'ajoutee' && ['marche', 'mobilite', 'autre'].includes(s.type));
}

// ----- Construire les séances -----
const VOLUME_MUSCU = {
  debutant: { series: 2, reps: '12', repos: 120, gainage: '30 s', duree: 50 },
  pratique: { series: 3, reps: '8–10', repos: 150, gainage: '45 s', duree: 65 },
  habitue: { series: 4, reps: '6–8', repos: 180, gainage: '60 s', duree: 80 }
};
// Les temps de repos (en secondes). Exercices lourds : ceux qui font travailler plusieurs gros muscles
// avec une charge ; entre 2 et 3 min selon le niveau et la phase. Tous les autres : 1 min 30.
const EXERCICES_LOURDS = ['developpe-couche', 'chest-press', 'developpe-incline', 'dips', 'tractions', 'tirage-vertical',
  'rowing-haltere', 'rowing-machine', 'developpe-militaire', 'squat-barre', 'goblet-squat', 'presse', 'squat-bulgare', 'sdt-roumain', 'hip-thrust'];
const REPOS_AUTRES = 90;
const REPOS_CIRCUIT = 60;        // entre deux exercices d'un circuit
const REPOS_TOUR = 150;          // entre deux tours d'un circuit
function reposExercice(id, niveau, style, court) {
  if (!EXERCICES_LOURDS.includes(id)) return REPOS_AUTRES;
  const repos = Math.max(120, Math.min(180, VOLUME_MUSCU[niveau].repos + REPOS_PHASE[style]));
  return court ? 120 : repos;
}
// Les séances déjà construites (aujourd'hui déjà noté, jours passés) prennent aussi les nouveaux repos
function majRepos(plan) {
  Object.values(plan.jours || {}).flatMap((s) => (s ? [s, s.normale] : [])).filter((s) => s && s.type === 'muscu').forEach((s) => {
    (s.exercices || []).forEach((e) => {
      e.repos = s.mode === 'poids' ? REPOS_CIRCUIT
        : EXERCICES_LOURDS.includes(e.id) ? Math.max(120, Math.min(180, e.repos || 0)) : REPOS_AUTRES;
    });
    if (s.mode === 'poids' && s.description) {
      s.description = s.description.replace(/avec [^,]+ de pause, puis .+? de repos entre les tours/, `avec ${texteRepos(REPOS_CIRCUIT)} de pause, puis ${texteRepos(REPOS_TOUR)} de repos entre les tours`);
    }
  });
}
// 30 -> « 30 s », 90 -> « 1 min 30 », 120 -> « 2 min »
function texteRepos(s) {
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')}` : ''}`;
}
// Deux versions par zone (A et B), avec des exercices différents
const MODELES_MUSCU = {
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
const GAINAGE = {
  debutant: [['planche', 'dead-bug'], ['planche-laterale', 'mountain-climbers']],
  pratique: [['planche', 'dead-bug'], ['planche-laterale', 'pallof'], ['mountain-climbers', 'planche']],
  habitue: [['pallof', 'releves-jambes'], ['planche-laterale', 'mountain-climbers'], ['dead-bug', 'planche']]
};
const MOBILITE = ['livre-ouvert', 'hanche-9090', 'chat-vache', 'mobilite-epaule', 'etirement-psoas', 'etirement-ischios', 'etirement-mollets', 'etirement-pectoraux'];

// Circuits au poids du corps (affichés avec les versions « maison » ou « dehors » des exercices)
const MODELES_POIDS = {
  haut: { A: ['pompes', 'rowing-table', 'superman', 'pompes-piquees'], B: ['developpe-incline', 'rowing-haltere', 'elevations-laterales', 'face-pull', 'curl'] },
  bas: { A: ['squat-barre', 'fentes-marchees', 'montees-banc', 'mollets'], B: ['squat-bulgare', 'sdt-roumain', 'hip-thrust', 'fentes-laterales'] }
};
const TOURS_CIRCUIT = { debutant: 2, pratique: 3, habitue: 4 };

// options : mode ('salle' ou 'poids'), court (séance peu aimée : 30-35 min, l'essentiel), pourquoi
function seanceMuscu(focus, variante, r, numero, options = {}) {
  const niveau = r.niveauMuscu;
  const v = VOLUME_MUSCU[niveau];
  const mode = options.mode || 'salle';
  const court = !!options.court;
  const modeles = mode === 'poids' ? MODELES_POIDS : MODELES_MUSCU;
  const liste = (zone) => (mode === 'salle' ? modeles[zone][variante][niveau] : modeles[zone][variante]);
  // Corps entier : les 2 premiers exercices du bas, puis les 2 premiers du haut
  let ids = focus === 'complet' ? liste('bas').slice(0, 2).concat(liste('haut').slice(0, 2)) : liste(focus);
  if (court && focus !== 'complet') ids = ids.slice(0, 3); // les exercices essentiels seulement
  // Circuit : un exercice devenu facile passe à sa variante plus dure (si elle n'est pas déjà dans la séance)
  const adaptPoids = mode === 'poids' ? adaptation().poids : {};
  const plusDur = [];
  if (mode === 'poids') {
    ids = ids.map((id) => {
      const cible = adaptPoids[id] && adaptPoids[id].remplace;
      if (cible && !ids.includes(cible)) { plusDur.push(`${nomExercice(cible)} à la place de ${nomExercice(id)}`); return cible; }
      return id;
    });
  }
  const autreVariante = variante === 'A' ? 'B' : 'A';
  const autre = focus === 'complet' ? [] : (mode === 'salle' ? modeles[focus][autreVariante][niveau] : modeles[focus][autreVariante]);
  // Rotation des exercices toutes les 4 semaines ; une nouvelle phase décale encore la rotation
  const phase = options.phase || 1;
  const style = stylePhase(phase);
  const bloc = Math.floor((options.semaine || 0) / 4) + (phase - 1) * 2;
  // La version B évite aussi les exercices que la version A vient de recevoir (2 séances de haut dans la semaine)
  const changementA = variante === 'B' && focus !== 'complet' ? exerciceDuBloc(autre, bloc, niveau, mode, ids, 0) : null;
  const changement = exerciceDuBloc(ids, bloc, niveau, mode, autre.concat(changementA ? changementA.ids : []), variante === 'B' ? 1 : 0);
  if (changement) ids = changement.ids;
  const gainage = GAINAGE[niveau][numero % GAINAGE[niveau].length].slice(0, court ? 1 : 2);
  const zone = { haut: 'haut du corps', bas: 'bas du corps', complet: 'corps entier' }[focus];
  let s;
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
  if (STYLES_PHASE[style].texte) s.styleTexte = STYLES_PHASE[style].texte.replace('{n}', phase);
  if (mode === 'poids' && style === 2) s.description += ' Cette phase : descends lentement (3 s) à chaque répétition.';
  if (plusDur.length) s.progres = `Tu as progressé : ${plusDur.join(', ')}.`;
  if (changement) { s.nouveaute = `Nouveau pour 4 semaines : ${changement.texte}.`; s.remplacements = changement.remplacements; }
  return s;
}

// Haut du corps : au moins autant de tirages que de poussées (les épaules, surtout avec le padel).
// Les listes sont rangées pour que la version courte (3 premiers exercices) le respecte aussi.
function estPoussee(id) { const e = EXERCICES[id]; return e.mvt === 'pousser' || (e.mvt === 'epaules' && id !== 'elevations-laterales'); }
function estTirage(id) { return EXERCICES[id].mvt === 'tirer'; }
function equilibreHaut(ids) { return ids.filter(estTirage).length >= ids.filter(estPoussee).length; }

// Toutes les 4 semaines, 2 exercices de la séance changent, pour varier :
// même type de mouvement, adaptés au niveau et au lieu, pas déjà dans l'autre version (A ou B).
// Au bloc suivant, ce sont 2 autres exercices qui changent.
const NIVEAU_MAX = { debutant: 1, pratique: 2, habitue: 3 };
function exerciceDuBloc(ids, bloc, niveau, mode, autres = [], decalage = 0) {
  if (bloc <= 0 || !ids.length) return null;
  const lieux = mode === 'poids' ? lieuxPoidsDuCorps() : ['salle'];
  const bloques = exercicesBloques();
  // Seulement les exercices faisables tels quels ici (pas un renvoi vers un autre exercice)
  const faisable = (e) => e.lieux.some((l) => lieux.includes(l)) || lieux.some((l) => e.equiv && typeof e.equiv[l] === 'object');
  const nomDe = (id) => { const v = versionPourLieux(id, lieux); return v ? v.nom : null; };
  const liste = ids.slice();
  const changes = [];
  const remplacements = {}; // nouvel exercice -> celui qu'il remplace (pour estimer sa charge)
  const positions = [...new Set([(bloc - 1) % ids.length, (bloc + 1) % ids.length])];
  for (const i of positions) {
    const noms = new Set(liste.concat(autres).map(nomDe));
    const ancien = EXERCICES[liste[i]];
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

function seanceCardio(sorte, r, semaine, phase = 1) {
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

function seanceLegere(recup, numero, r, pref = preferencesSport()) {
  // Une rotation des exercices de mobilité, pour varier d'une séance à l'autre
  const peu = pref.mobilite === 'pasTrop';
  const nb = peu ? 3 : pref.mobilite === 'aime' ? 6 : 5;
  const ids = Array.from({ length: nb }, (_, i) => MOBILITE[(numero * 3 + i) % MOBILITE.length]);
  const mobilite = ids.map((id) => ({ id, series: peu ? 1 : 2, reps: EXERCICES[id].mvt === 'etirement' ? '30 s par côté' : '45 s' }));
  const pourquoi = peu ? '10 min de mobilité gardées, l’essentiel : elles évitent les raideurs et protègent tes genoux et ton dos.' : null;
  if (recup) {
    return { type: 'recup', intensite: 'leger', duree: peu ? 15 : 20, titre: 'Récupération', description: 'Mobilité et étirements doux, sans forcer.', exercices: mobilite, ...(pourquoi ? { pourquoi } : {}) };
  }
  const doux = r.niveauCourse === 'debutant' ? 'Marche rapide' : 'Footing très doux';
  return {
    type: 'leger', intensite: 'leger', duree: peu ? 30 : 35, titre: pref.mobilite === 'aime' ? 'Séance légère et mobilité' : 'Séance légère',
    description: `${doux} 20 min, puis mobilité.`,
    exercices: [{ id: 'marche-active', duree: 20 }].concat(mobilite.slice(0, peu ? 3 : nb - 1)),
    ...(pourquoi ? { pourquoi } : {})
  };
}

function seanceTest(r, besoin) {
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

// ----- Les éléments de la semaine et leurs règles -----
// bas, haut : muscu ; dur : fractionné (ou vitesse et appuis) ; facile : footing facile ;
// leger : séance légère ; test : séance test
const CHARGE_ELEMENT = {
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
};

// Ordre d'importance des séances selon l'objectif (les premières sont gardées en priorité)
const PRIORITES_SPORT = {
  perte: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile'],
  masse: ['bas', 'haut', 'haut', 'bas', 'facile', 'dur'],
  endurance: ['dur', 'bas', 'facile', 'haut', 'haut', 'bas'],
  evenement: ['dur', 'bas', 'facile', 'haut', 'haut', 'bas'],
  performance: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile'],
  autre: ['bas', 'haut', 'dur', 'haut', 'bas', 'facile']
};

// Ce qu'une séance déjà faite (ou prévue avant aujourd'hui) représente dans la semaine
function elementsDe(s) {
  if (!s || s.type === 'repos' || s.statut === 'pas-faite') return [];
  const t = s.type;
  if (t === 'test') return ['test'];
  if (t === 'padel') return ['padel'];
  if (t === 'muscu') {
    const zone = s.focus || s.zone || 'complet';
    return zone === 'complet' ? ['bas', 'haut'] : [zone];
  }
  if (t === 'cardio') return [/fractionne|agilite/.test(s.sorte) ? 'dur' : 'facile'];
  if (t === 'fractionne') return ['dur'];
  if (['footing', 'velo', 'rameur'].includes(t)) return ['facile'];
  if (['leger', 'recup', 'mobilite', 'marche'].includes(t)) return ['leger'];
  return ['autre'];
}

// Place les éléments sur les jours libres : on essaie toutes les possibilités et on garde la meilleure.
// Règles strictes : jamais deux séances dures du même groupe à moins de 48 h ; pas de séance intense
// la veille d'un tournoi ; pas de séance de jambes juste après une course ; test sur des jambes fraîches.
// Score (plus petit = mieux) : deux jours durs d'affilée (+3), trois d'affilée (+10), repos ailleurs que le dimanche (+4),
// test pas en premier.
// options.longue : la dernière séance facile est une sortie longue (de préférence le week-end)
const estWeekEnd = (d) => [0, 6].includes(new Date(`${d}T12:00:00`).getDay());
function placerElements(jours, fixes, elements, avant, options = {}) {
  const libres = jours.filter((d) => !fixes[d]);
  const aPlacer = elements.concat(Array(Math.max(0, libres.length - elements.length)).fill('repos'));
  let meilleur = null, meilleurScore = Infinity;
  const choix = {};

  const chargeDe = (d, i) => (i < 0 ? avant : CHARGE_ELEMENT[fixes[d] || choix[d]]);
  const autorise = (el, i) => {
    const d = jours[i];
    const p = chargeDe(jours[i - 1], i - 1);
    const c = CHARGE_ELEMENT[el];
    const veille = i + 1 < jours.length ? fixes[jours[i + 1]] === 'padel' : estTournoi(ajouterJours(d, 1));
    if (veille && (estDure(c) || el === 'test')) return false;
    if (c.jambesDur && p.jambesDur) return false;
    if (c.hautDur && p.hautDur) return false;
    const n = i + 1 < jours.length && fixes[jours[i + 1]] ? CHARGE_ELEMENT[fixes[jours[i + 1]]] : null; // un jour fixé juste après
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
    const el = jours.map((d) => fixes[d] || choix[d]);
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
  const essayer = (i, restants) => {
    if (i === jours.length) {
      const s = score();
      if (s < meilleurScore) { meilleurScore = s; meilleur = { ...choix }; }
      return;
    }
    const d = jours[i];
    if (fixes[d]) return essayer(i + 1, restants);
    const vus = new Set();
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

const VERSION_PLAN = 11; // à augmenter quand la façon de construire la semaine change

// Construit (ou reconstruit) la semaine à partir du jour « depuis ».
// Les jours d'avant ne changent pas : on tient compte de ce qui y a vraiment été fait.
function planifierSemaine(lundi, depuis = lundi) {
  const r = reglagesSport();
  if (!r) return;
  etat.plansSport = etat.plansSport || {};
  const plan = etat.plansSport[lundi] || (etat.plansSport[lundi] = { jours: {} });
  const semaineJours = joursDeLaSemaine(lundi);
  const debut = depuis < lundi ? lundi : depuis;
  const semaine = semaineDepuisDebut(lundi);
  // Beaucoup de séances « dures » la semaine d'avant : une séance de moins cette semaine
  // Semaine plus légère : séances « dures » la semaine d'avant, reprise après une pause,
  // ou maintien entre deux phases (une séance de moins, muscu plus courte)
  // (une semaine compte si au moins 4 de ses jours sont dans la reprise ou le maintien)
  const allegee = semaineJours.filter((d) => enReprise(d)).length >= 4 ? 'reprise'
    : semaineJours.filter((d) => enMaintienPrevu(d)).length >= 4 ? 'maintien'
    : semaineAAlleger(lundi) ? 'dur' : null;
  const n = Math.max(1, Math.min(7, r.seances) - (allegee && r.seances > 2 ? 1 : 0));
  plan.allegee = allegee;
  const plusCourt = allegee === 'reprise' || allegee === 'maintien';
  const phase = numeroPhase();
  const objectif = PRIORITES_SPORT[etat.profil.objectif] ? etat.profil.objectif : 'autre';

  // 1. Ce qui est déjà fait cette semaine (avant « debut ») : le réel s'il est noté, sinon le prévu
  const faits = { test: 0, bas: 0, haut: 0, dur: 0, facile: 0, leger: 0, padel: 0, autre: 0 };
  let seancesFaites = 0;
  semaineJours.filter((d) => d < debut).forEach((d) => {
    const source = seancesQuiComptent(d).filter(compteCommeSeance);
    if (source.length) seancesFaites += 1;
    source.flatMap(elementsDe).forEach((e) => { faits[e] += 1; });
  });

  // 2. Les jours fixés : tournois, et séance légère le lendemain d'un tournoi
  const jours = semaineJours.filter((d) => d >= debut);
  const fixes = {};
  jours.forEach((d) => {
    if (enPause(d)) fixes[d] = 'pause'; // mode pause : pas de séance imposée
    else if (estTournoi(d)) fixes[d] = 'padel';
    else if (estTournoi(ajouterJours(d, -1))) fixes[d] = 'lendemain';
  });
  // Les séances posées avec le coach (décalées, allégées, changées) : gardées telles quelles
  const choisies = {};
  jours.forEach((d) => {
    const s = (etat.profil.modifsSport || {})[d];
    if (!s || fixes[d] === 'pause' || fixes[d] === 'padel') return;
    if (estTournoi(ajouterJours(d, 1)) && (estDure(chargeSeance(s)) || s.type === 'test')) return; // jamais d'intense la veille d'un tournoi
    choisies[d] = s;
    const e = elementsDe(s);
    fixes[d] = e.length > 1 ? 'complet' : CHARGE_ELEMENT[e[0]] ? e[0] : 'repos';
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
  const elements = [];
  // Séance test : en premier, tant qu'elle n'est pas faite ; pour un débutant en muscu,
  // les vraies charges se cherchent à partir de la semaine 3.
  // (seulement pour ce qui manque dans les références)
  const besoin = faits.test ? null : besoinTest(semaine);
  if (besoin && aPlacer > 0) elements.push('test');
  // Les préférences : plus de ce que tu aimes, le minimum utile de ce que tu aimes moins
  const pref = preferencesSport();
  const mode = modeMuscu(pref);
  const facile = sportFacile(pref);
  const dur = sportDur(pref);
  const note = {
    bas: NOTE_PREF[pref[mode]], haut: NOTE_PREF[pref[mode]],
    facile: NOTE_PREF[pref[facile]],
    dur: NOTE_PREF[pref[dur]]
  };
  // Séances légères pour alterner (une à partir de 6 séances, une de plus si tu aimes la mobilité),
  // sauf si un lendemain de tournoi en tient lieu
  const legeres = Math.max(0, (n >= 6 ? 1 : 0) + (pref.mobilite === 'aime' && n >= 5 ? 1 : 0) - legeresSemaine);
  const base = PRIORITES_SPORT[objectif].slice();
  // Ce que tu aimes revient plus souvent
  if (note.facile === 2) base.push('facile');
  if (note.dur === 2) base.push('dur');
  if (note.bas === 2) base.push('haut');
  const retirer = (liste, el, combien) => {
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
  const garde = [];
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
  while (elements.length < aPlacer - legeres && priorites.length) elements.push(priorites.shift());
  // La veille d'un tournoi, pas de séance intense : s'il y a plus de séances intenses que de jours
  // possibles, les dernières deviennent un cardio facile (ou une séance légère si tu n'aimes pas ça)
  const intense = (el) => estDure(CHARGE_ELEMENT[el]) || el === 'test';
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
  const avant = chargeJour(ajouterJours(debut, -1));
  const longue = ['endurance', 'evenement', 'perte'].includes(objectif) && facile === 'course';
  const optionsPlacement = { longue };
  let choix = placerElements(jours, fixes, elements, avant, optionsPlacement);
  while (!choix) {
    const ordre = ['facile', 'dur', 'haut', 'bas', 'complet', 'test'];
    const cible = ordre.find((el) => elements.lastIndexOf(el) >= 0 && !(el === 'bas' && elements.filter((e) => e === 'bas').length === 1 && ordre.slice(0, 3).some((x) => elements.includes(x))));
    if (!cible) { elements.pop(); } else elements[elements.lastIndexOf(cible)] = 'leger';
    choix = placerElements(jours, fixes, elements, avant, optionsPlacement);
  }

  // 5. Les séances, dans l'ordre de la semaine (haut A puis haut B, bas A puis bas B)
  const compte = { haut: faits.haut, bas: faits.bas, muscu: faits.haut + faits.bas, facile: faits.facile };
  let numero = semaine * 7;
  jours.forEach((d) => {
    numero += 1;
    const el = fixes[d] || choix[d];
    let s;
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
      s = seanceMuscu('complet', semaine % 2 === 0 ? 'A' : 'B', r, numero, { semaine, phase,
        mode, court: (note.bas === 0 && mode === 'salle') || plusCourt,
        pourquoi: 'Haut et bas du corps regroupés : avec tes tournois, c’est le seul jour possible pour une séance intense cette semaine.'
      });
      compte.bas += 1; compte.haut += 1; compte.muscu += 1;
    }
    else if (el === 'test') s = seanceTest(r, besoin);
    else if (el === 'bas' || el === 'haut') {
      const court = note[el] === 0 || plusCourt;
      let pourquoi = null;
      if (court) {
        pourquoi = padels
          ? 'Séance de renforcement gardée, en version courte : elle protège tes genoux, ton dos et tes épaules, très sollicités au padel.'
          : 'Séance de renforcement gardée, en version courte : elle protège tes genoux et ton dos.';
      } else if (mode === 'poids' && lieuxDisponibles().includes('salle')) {
        pourquoi = 'Circuit au poids du corps plutôt que la salle, comme tu préfères.';
      }
      // A et B alternent aussi d'une semaine à l'autre
      if (plusCourt && note[el] !== 0) pourquoi = allegee === 'reprise' ? 'Version courte : semaine de reprise après ta pause.' : 'Version courte : semaine de maintien entre deux phases.';
      s = seanceMuscu(el, (compte[el] + semaine) % 2 === 0 ? 'A' : 'B', r, compte.muscu + semaine, { mode, court, pourquoi, semaine, phase });
      compte[el] += 1; compte.muscu += 1;
    } else if (el === 'dur') {
      s = dur === 'fractionne' ? seanceCardio(objectif === 'performance' ? 'agilite' : 'fractionne', r, semaine, phase) : seanceCardio(`${dur}-fractionne`, r, semaine, phase);
    } else if (el === 'facile') {
      // Course : la première est un footing, la suivante une sortie longue (endurance, événement, perte de poids)
      // La sortie longue : la dernière course facile de la semaine
      const derniere = jours.filter((x) => choix[x] === 'facile').pop();
      s = facile === 'course' ? seanceCardio(longue && d === derniere ? 'longue' : 'footing', r, semaine) : seanceCardio(facile, r, semaine);
      compte.facile += 1;
    }
    else s = { type: 'repos', intensite: 'repos', titre: 'Repos', description: 'Journée sans séance.' };
    s.id = `plan-${d}`;
    plan.jours[d] = s;
  });
  plan.genere = cleDuJour();
  plan.version = VERSION_PLAN;
}

// Après un changement (réel noté, tournoi, réglages) : on réorganise le reste de la semaine.
// Aujourd'hui est reconstruit seulement s'il n'y a encore rien de noté.
function reorganiser(lundi = lundiDe(cleDuJour())) {
  const auj = cleDuJour();
  if (ajouterJours(lundi, 6) < auj) {
    // Semaine passée : on n'y touche pas. Mais si c'est la semaine dernière, elle compte pour
    // la fatigue de celle-ci : on refait la semaine en cours.
    if (ajouterJours(lundi, 7) === lundiDe(auj)) reorganiser(lundiDe(auj));
    return;
  }
  // Les semaines suivantes déjà construites dépendent de celle-ci : on les refera à l'affichage
  // (à faire avant tout : le dimanche, il n'y a plus que la semaine suivante à réorganiser)
  Object.keys(etat.plansSport || {}).filter((l) => l > lundi).forEach((l) => { delete etat.plansSport[l]; });
  const planExiste = etat.plansSport && etat.plansSport[lundi] && etat.plansSport[lundi].jours[auj];
  const depuis = lundi > auj ? lundi : (seancesDuJour(auj).length && planExiste ? ajouterJours(auj, 1) : auj);
  if (depuis > ajouterJours(lundi, 6)) return;
  planifierSemaine(lundi, depuis);
}

// ----- Dire ce qui a changé après une réorganisation -----
// photoPlan : les titres des 14 jours à venir ; changementsPlan : ceux qui ne sont plus les mêmes
function photoPlan() {
  const lundi = lundiDe(cleDuJour());
  const photo = {};
  if (!reglagesSport()) return photo;
  [lundi, ajouterJours(lundi, 7)].forEach((l) => {
    const plan = planDeLaSemaine(l);
    joursDeLaSemaine(l).filter((d) => d > cleDuJour() && plan.jours[d]).forEach((d) => { photo[d] = plan.jours[d].titre; });
  });
  return photo;
}
function changementsPlan(avant) {
  const fin = ajouterJours(lundiDe(cleDuJour()), new Date(`${cleDuJour()}T12:00:00`).getDay() === 0 ? 13 : 6);
  const apres = photoPlan();
  return Object.keys(apres).filter((d) => d <= fin && avant[d] && avant[d] !== apres[d]).sort()
    .map((d) => ({ date: d, avant: avant[d], apres: apres[d] }));
}

// Le plan d'une semaine (construit s'il n'existe pas encore)
function planDeLaSemaine(lundi) {
  if (!reglagesSport()) return null;
  const auj = cleDuJour();
  if (!etat.plansSport || !etat.plansSport[lundi]) {
    if (ajouterJours(lundi, 6) < auj) return { jours: {} }; // semaine passée sans plan
    planifierSemaine(lundi, lundi > auj ? lundi : auj);
    sauver();
  } else if (etat.plansSport[lundi].version !== VERSION_PLAN) {
    // Semaine construite par une ancienne version de l'appli : les repos partout, puis on refait la suite
    majRepos(etat.plansSport[lundi]);
    etat.plansSport[lundi].version = VERSION_PLAN;
    if (ajouterJours(lundi, 6) >= auj) reorganiser(lundi);
    sauver();
  }
  return etat.plansSport[lundi];
}

// ----- Charge de travail : pour faire les répétitions prévues en gardant 2 en réserve -----
function chargeConseillee(idBase, reps, version) {
  if (!version || version.lieu !== 'salle' || version.id !== idBase) return null;
  // La charge adaptée après tes dernières séances, si elle est plus récente que ta référence
  const adapte = adaptation().charges[idBase];
  const ref = referenceSportBrute();
  const dateRef = ref.datesE1rm[idBase];
  if (adapte && (!dateRef || adapte.date >= dateRef)) {
    const cible = parseInt(reps, 10);
    if (!adapte.repsCible || !cible || cible === adapte.repsCible) return adapte.kg;
    return arrondiMateriel((adapte.kg * (1 + (adapte.repsCible + 2) / 30)) / (1 + (cible + 2) / 30));
  }
  return kgDepuisE1rm(ref, idBase, reps);
}

// La charge d'un exercice tout juste arrivé, sans référence : environ 80 % de celle de
// l'exercice qu'il remplace, arrondie au 2,5 kg inférieur (barre <-> haltères : par haltère).
// Elle est remplacée par la vraie dès que tu notes tes charges.
function chargeEstimee(e, v, s) {
  const ancien = s && s.remplacements && s.remplacements[e.id];
  if (!ancien || !v || v.lieu !== 'salle' || v.id !== e.id) return null;
  if (['dips', 'tractions'].includes(e.id)) return null; // au poids du corps : pas de charge à estimer
  const vAncien = versionPourLieux(ancien, ['salle']);
  const c = chargeConseillee(ancien, e.reps, vAncien);
  if (!c) return null;
  // Haltères : dans le nom (« Développé incliné haltères ») ou dans l'exécution (squat gobelet : un haltère)
  const halteres = (x) => /halt[eè]re/i.test(`${x.nom} ${x.execution || ''}`);
  let kg = c * 0.8;
  if (halteres(vAncien) && !halteres(v)) kg *= 2;
  if (!halteres(vAncien) && halteres(v)) kg /= 2;
  return Math.max(2.5, Math.floor(kg / 2.5) * 2.5);
}
// La charge à afficher : la vraie si elle existe, sinon l'estimation
function chargeAffichee(e, v, s) {
  const vraie = chargeConseillee(e.id, e.reps, v);
  if (vraie) return { kg: vraie, estimee: false };
  const est = chargeEstimee(e, v, s);
  return est ? { kg: est, estimee: true } : null;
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
