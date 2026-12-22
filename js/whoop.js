// ============================================================
// whoop.js : la connexion à Whoop et ce que l'appli fait des données
// ============================================================
// L'appli ne voit JAMAIS les clés Whoop : elles restent côté Supabase (Edge Functions).
// L'appli demande seulement « connecter », « synchroniser », « déconnecter » à la fonction « whoop »,
// puis lit ses données Whoop (table whoop_donnees, protégée par la RLS).
//
// Ce qu'on en fait :
//  - les séances Whoop (dont le padel) remplissent le « réel » de la semaine, et la suite se réorganise ;
//  - récupération basse : la séance du jour est proposée en version plus légère ;
//  - la dépense de calories mesurée remplace la formule pour l'objectif ;
//  - sommeil et récupération dans l'écran Suivi.

const CLE_WHOOP = 'coach-v1-whoop';
const SYNCHRO_WHOOP_MIN = 15;     // au plus une synchro Whoop toutes les 15 minutes
const JOURS_DEPENSE_WHOOP = 14;   // la dépense : moyenne des 14 derniers jours complets…
const JOURS_DEPENSE_MINIMUM = 7;  // …s'il y en a au moins 7
const RECUP_BASSE = 34;           // sous 34 %, Whoop affiche la récupération en rouge
const RECUP_HAUTE = 67;           // à partir de 67 %, en vert ; entre les deux, en orange
const RECUP_ALLEGER = 50;         // sous 50 %, on propose la version légère d'une séance intense
function couleurRecup(score) { return score >= RECUP_HAUTE ? 'haute' : score >= RECUP_BASSE ? 'moyenne' : 'basse'; }
const SEANCE_WHOOP_MIN = 10;      // les activités de moins de 10 minutes sont ignorées

function lireCacheWhoop() {
  // connecte : true, false, ou null (« pas encore vérifié » sur cet appareil)
  try { return Object.assign({ connecte: null, lignes: [] }, JSON.parse(localStorage.getItem(CLE_WHOOP)) || {}); } catch (e) { return { connecte: null, lignes: [] }; }
}
let cacheWhoop = lireCacheWhoop();
// La connexion Whoop est rangée dans le compte (Supabase), pas sur l'appareil. Ici, il n'y a qu'une copie
// pour l'affichage : l'effacer (déconnexion du compte, autre compte) ne déconnecte pas le Whoop.
function oublierWhoopIci() {
  cacheWhoop = { connecte: null, lignes: [] };
  messageWhoop = null;
  localStorage.removeItem(CLE_WHOOP);
}
// Juste après la connexion au compte sur un appareil : le Whoop y est-il déjà relié ?
function verifierWhoopApresConnexion() {
  if (whoopPossible() && !choixRecuperation) return synchroniserWhoop(true);
}
function ecrireCacheWhoop() { localStorage.setItem(CLE_WHOOP, JSON.stringify(cacheWhoop)); }
let messageWhoop = null;   // { texte, erreur } affiché dans le Profil
let whoopOccupe = false;

function whoopPossible() { return !!client && !!synchro.compte && !connexionPerdue; }

// ----- Appeler la fonction « whoop » (le jeton de session part tout seul) -----
async function appelerWhoop(action, extra = {}) {
  const { data, error } = await client.functions.invoke('whoop', { body: { action, ...extra } });
  if (error) {
    let detail = null;
    try { detail = await error.context.json(); } catch (e) { /* pas de détail */ }
    const err = new Error((detail && detail.erreur) || 'Whoop ne répond pas pour le moment.');
    err.base = detail && detail.erreur === 'base pas prête';
    err.code = detail && detail.code;
    throw err;
  }
  return data;
}

// ----- Les données Whoop par type -----
function whoopDe(type) { return (cacheWhoop.lignes || []).filter((l) => l.type === type); }
function recuperationDu(date) {
  const r = whoopDe('recuperation').find((l) => l.jour === date);
  return r && r.donnees.etat === 'SCORED' && !r.donnees.calibrage && typeof r.donnees.score === 'number' ? r.donnees : null;
}
// L'effort de la journée (le « strain » de Whoop, de 0 à 21) : il monte au fil du jour
const EFFORT_MAXIMUM = 21;
function effortDu(date) {
  const cycles = whoopDe('cycle').filter((l) => l.jour === date && typeof l.donnees.effort === 'number')
    .sort((a, b) => String(b.donnees.debut).localeCompare(String(a.donnees.debut)));
  return cycles.length ? cycles[0].donnees.effort : null;
}
function sommeilDu(date) {
  const nuits = whoopDe('sommeil').filter((l) => l.jour === date && !l.donnees.sieste && l.donnees.etat === 'SCORED');
  if (!nuits.length) return null;
  const principale = nuits.reduce((a, b) => (b.donnees.minutes > a.donnees.minutes ? b : a)).donnees;
  return { minutes: nuits.reduce((t, n) => t + (n.donnees.minutes || 0), 0), performance: principale.performance };
}

// ============================================================
// Synchroniser : la fonction lit Whoop, puis on relit nos données
// ============================================================
async function synchroniserWhoop(forcer = false) {
  if (!whoopPossible() || whoopOccupe) return;
  if (!forcer && cacheWhoop.connecte && cacheWhoop.essai && Date.now() - cacheWhoop.essai < SYNCHRO_WHOOP_MIN * 60000) return;
  whoopOccupe = true;
  const compte = synchro.compte.id;
  cacheWhoop.essai = Date.now();
  ecrireCacheWhoop();
  try {
    const r = await appelerWhoop('synchroniser');
    if (!synchro.compte || synchro.compte.id !== compte) return; // on a changé de compte entre-temps
    if (!r.connecte) {
      // Pas de Whoop dans ce compte (ou déconnecté depuis un autre appareil, qui a déjà retiré les séances)
      cacheWhoop = { connecte: false, lignes: [], essai: cacheWhoop.essai };
      ecrireCacheWhoop();
      whoopOccupe = false;
      rafraichirApresWhoop();
      return;
    }
    const depuis = ajouterJours(cleDuJour(), -45);
    const { data, error } = await client.from('whoop_donnees').select('type, whoop_id, jour, donnees').gte('jour', depuis).order('jour');
    if (error) throw new Error('Lecture des données Whoop impossible.');
    if (!synchro.compte || synchro.compte.id !== compte) return;
    cacheWhoop = { connecte: true, reconnecter: !!r.reconnecter, derniereSynchro: r.derniereSynchro, essai: cacheWhoop.essai, lignes: data || [] };
    ecrireCacheWhoop();
    if (appliquerWhoop()) sauver();
    whoopOccupe = false; // avant de redessiner : sinon le bouton reste sur « Mise à jour… »
    messageWhoop = null; // tout va bien : l'ancienne erreur disparaît
    rafraichirApresWhoop();
    if (!r.reconnecter) importerHistoriqueWhoop(); // une seule fois : les 6 mois d'avant (pour « Ce qu'on remarque »)
  } catch (e) {
    messageWhoop = { texte: e.base ? `La base n’est pas prête : lance le script whoop.sql dans Supabase${e.code ? ` (code ${e.code})` : ''}.` : e.message, erreur: true };
    whoopOccupe = false;
    rafraichirApresWhoop();
  } finally {
    whoopOccupe = false;
  }
}
// L'historique Whoop des 6 derniers mois, demandé une seule fois (il reste ensuite dans le compte)
const JOURS_HISTORIQUE_WHOOP = 180;
let historiqueEnCours = false;
async function importerHistoriqueWhoop() {
  if (!etat.profil || etat.profil.whoopHistorique || historiqueEnCours) return;
  historiqueEnCours = true;
  try { await demanderHistoriqueWhoop(); } finally { historiqueEnCours = false; }
}
async function demanderHistoriqueWhoop() {
  try {
    const r = await appelerWhoop('historique', { jours: JOURS_HISTORIQUE_WHOOP });
    if (!r.connecte) return;
    etat.profil.whoopHistorique = cleDuJour();
    sauver();
    majLiens(true); // de nouvelles données : on recalcule les liens tout de suite
  } catch (e) {
    messageWhoop = { texte: 'L’historique Whoop (6 mois) n’a pas pu être récupéré : nouvel essai à la prochaine ouverture.', erreur: true };
  }
}
function rafraichirApresWhoop() {
  const enSaisie = document.getElementById('feuille').open || document.activeElement?.matches('input, select, textarea');
  if (!enSaisie) afficher();
  majMotMatin(); // la récup du jour vient peut-être d'arriver
}

// ============================================================
// Appliquer les données : séances réelles et dépense
// ============================================================
// Le sport Whoop -> le type de séance de l'appli
function typeDepuisWhoop(sport) {
  const s = String(sport || '').toLowerCase().replace(/[_-]/g, ' ');
  if (/padel|paddle ?tennis|^tennis/.test(s)) return 'padel'; // le tennis compte comme du padel
  if (/walk|hik|ruck|stroller/.test(s)) return 'marche'; // avant « track », « run »…
  if (/run|jog|track/.test(s)) return 'footing';
  if (/cycl|spin|bik|velo/.test(s)) return 'velo';
  if (/row/.test(s)) return 'rameur';
  if (/weight|strength|power|functional|crossfit|body ?build|calisthenics/.test(s)) return 'muscu';
  if (/yoga|stretch|pilates|mobility/.test(s)) return 'mobilite';
  return 'autre';
}
const NOMS_WHOOP = {
  activity: 'Non précisée', other: 'Non précisée', walking: 'Marche', 'race walking': 'Marche rapide', 'dog walking': 'Promenade du chien', hiking: 'Randonnée', 'hiking rucking': 'Randonnée', rucking: 'Marche avec sac',
  running: 'Course', 'trail running': 'Trail', 'track & field': 'Athlétisme', padel: 'Padel', 'paddle tennis': 'Padel', tennis: 'Padel', 'table tennis': 'Tennis de table', pickleball: 'Pickleball', squash: 'Squash', badminton: 'Badminton',
  cycling: 'Vélo', 'mountain biking': 'VTT', spinning: 'Vélo en salle', spin: 'Vélo en salle', rowing: 'Rameur', weightlifting: 'Muscu', powerlifting: 'Force athlétique', 'functional fitness': 'Entraînement fonctionnel', 'strength trainer': 'Muscu', crossfit: 'CrossFit',
  hiit: 'HIIT', soccer: 'Football', football: 'Football américain', basketball: 'Basket', volleyball: 'Volley', handball: 'Handball', rugby: 'Rugby', baseball: 'Baseball', golf: 'Golf', dance: 'Danse', swimming: 'Natation', surfing: 'Surf',
  paddleboarding: 'Paddle', kayaking: 'Kayak', skiing: 'Ski', snowboarding: 'Snowboard', 'cross country skiing': 'Ski de fond', 'ice skating': 'Patinage', 'rock climbing': 'Escalade', climbing: 'Escalade', climber: 'Escalade',
  boxing: 'Boxe', kickboxing: 'Kick-boxing', 'martial arts': 'Arts martiaux', 'jiu jitsu': 'Jiu-jitsu', wrestling: 'Lutte', gymnastics: 'Gymnastique', 'jumping rope': 'Corde à sauter', elliptical: 'Vélo elliptique', stairmaster: 'Escaliers', 'horseback riding': 'Équitation', triathlon: 'Triathlon', duathlon: 'Duathlon',
  yoga: 'Yoga', 'hot yoga': 'Yoga', pilates: 'Pilates', stretching: 'Étirements', meditation: 'Méditation', sauna: 'Sauna', 'ice bath': 'Bain froid', breathwork: 'Respiration'
};
function nomSportWhoop(sport) {
  const s = String(sport || 'activity').toLowerCase().replace(/[_-]/g, ' ').trim();
  if (NOMS_WHOOP[s]) return NOMS_WHOOP[s];
  const type = typeDepuisWhoop(s);
  if (type === 'footing') return 'Course';
  return type === 'autre' ? 'Autre sport' : TYPES_REELS[type].nom; // jamais de nom en anglais
}
// Les activités qui ne sont pas des séances de sport (« activity » : Whoop n'a pas reconnu le sport)
function activiteLegereWhoop(sport) {
  const s = String(sport || 'activity').toLowerCase().replace(/[_-]/g, ' ').trim();
  return typeDepuisWhoop(s) === 'marche' || /^(activity|other|sauna|steam room|ice bath|cold plunge|meditation|breathwork|massage.*|commuting|driving|cooking|cleaning|household.*|yard ?work|gardening|gaming|shopping|childcare|napping|sleep)$/.test(s);
}
// La séance prévue ce jour-là correspond-elle à ce que Whoop a enregistré ?
function correspondAuPrevu(type, prevu) {
  if (!prevu) return false;
  if (type === 'padel') return prevu.type === 'padel';
  if (type === 'muscu') return prevu.type === 'muscu';
  if (type === 'mobilite' || type === 'marche') return ['leger', 'recup'].includes(prevu.type);
  if (prevu.type !== 'cardio') return false;
  if (type === 'footing') return ['footing', 'longue', 'fractionne', 'agilite'].includes(prevu.sorte);
  if (type === 'velo') return /^velo/.test(prevu.sorte);
  if (type === 'rameur') return /^rameur/.test(prevu.sorte);
  return false;
}
// Même famille d'effort (pour reconnaître une séance déjà notée à la main)
function memeFamille(a, b) {
  const famille = (t) => ({ fractionne: 'footing' }[t] || t);
  return famille(a) === famille(b);
}

// Remplit la séance prévue d'un jour avec ce que Whoop a enregistré :
//  - la séance Whoop qui correspond au prévu devient « fait comme prévu » ;
//  - sinon la plus importante devient « j'ai fait autre chose » (son type, sa durée) ;
//  - les autres séances du jour restent « ajoutées ». Rien n'est touché si tu as noté toi-même.
const POIDS_TYPE = { marche: 0, autre: 1, mobilite: 1 }; // à choisir en dernier ; les vrais sports : 2
function remplirPrevu(jour) {
  const plan = etat.plansSport && etat.plansSport[lundiDe(jour)];
  const prevu = plan && plan.jours[jour];
  if (!prevu || prevu.type === 'repos') return false;
  const duJour = seancesDuJour(jour);
  // Noté à la main (fait, autre chose) : on garde. « Pas faite » : Whoop peut montrer le contraire.
  if (duJour.some((s) => s.source !== 'whoop' && s.statut !== 'ajoutee' && s.statut !== 'pas-faite')) return false;
  const candidates = duJour.filter((s) => s.source === 'whoop' && !s.enPlus);
  if (!candidates.length) return false;
  const poids = (s) => POIDS_TYPE[s.type] ?? 2;
  const correspond = (s) => correspondAuPrevu(s.type === 'fractionne' ? 'footing' : s.type, prevu);
  const choisie = candidates.slice().sort((a, b) => correspond(b) - correspond(a) || poids(b) - poids(a) || (b.duree || 0) - (a.duree || 0))[0];
  const comme = correspond(choisie);
  const pasFaite = duJour.find((s) => s.statut === 'pas-faite');
  if (pasFaite && !comme) return false; // la séance prévue reste « pas faite », le reste est en plus
  let change = false;
  if (pasFaite) { etat.seances = etat.seances.filter((s) => s !== pasFaite); change = true; }
  candidates.forEach((s) => {
    const avant = `${s.statut}|${s.type}|${s.planId}`;
    if (s === choisie) {
      s.statut = comme ? 'fait' : 'autre';
      s.planId = prevu.id;
      if (comme) {
        if (s.type === 'footing' && prevu.sorte === 'fractionne') s.type = 'fractionne';
        if (prevu.sorte) s.sorte = prevu.sorte;
        if (s.type === 'muscu') { s.focus = prevu.focus; s.zone = prevu.focus; }
      }
    } else { s.statut = 'ajoutee'; delete s.planId; }
    if (`${s.statut}|${s.type}|${s.planId}` !== avant) change = true;
  });
  return change;
}

function appliquerWhoop() {
  let change = false;
  etat.seances = etat.seances || [];
  const auj = cleDuJour();
  planDeLaSemaine(lundiDe(auj)); // la semaine doit exister pour savoir ce qui était prévu
  const semainesTouchees = new Set();
  const ignorees = new Set((etat.profil && etat.profil.whoopIgnorees) || []); // annulées par toi
  // Deux appareils ont pu importer la même séance : on n'en garde qu'une
  const vues = new Set();
  const nombre = etat.seances.length;
  etat.seances = etat.seances.filter((s) => {
    if (s.source !== 'whoop' || !s.whoop) return true;
    if (vues.has(s.whoop.id)) return false;
    vues.add(s.whoop.id);
    return true;
  });
  if (etat.seances.length !== nombre) change = true;

  whoopDe('seance').forEach(({ whoop_id: id, jour, donnees: w }) => {
    if (jour > auj || (w.minutes || 0) < SEANCE_WHOOP_MIN || ignorees.has(id)) return;
    const infos = { id, sport: w.sport, kcal: w.kcal, fcMoy: w.fcMoy, fcMax: w.fcMax, effort: w.effort };
    const type = typeDepuisWhoop(w.sport);
    const distance = w.distance ? Math.round(w.distance / 10) / 100 : null;

    // 1. Déjà importée : on met à jour les chiffres Whoop (sans toucher à ce que tu as noté)
    const deja = etat.seances.find((s) => s.whoop && s.whoop.id === id);
    if (deja) {
      if (JSON.stringify(deja.whoop) !== JSON.stringify(infos)) { deja.whoop = infos; change = true; }
      if (estActivite(deja) && (deja.statut !== 'ajoutee' || deja.planId)) { // une marche ne remplit plus la séance prévue
        deja.statut = 'ajoutee'; delete deja.planId; semainesTouchees.add(lundiDe(jour)); change = true;
      }
      if (deja.source === 'whoop' && deja.type === 'autre' && type !== 'autre') { deja.type = type; change = true; } // la marche a maintenant son type
      return;
    }
    // 2. Une séance notée à la main le même jour, de la même famille : on la complète
    const plan = etat.plansSport && etat.plansSport[lundiDe(jour)];
    const prevu = plan && plan.jours[jour];
    const notee = seancesDuJour(jour).find((s) => !s.whoop && seanceRealisee(s)
      && (memeFamille(s.type, type) || (s.statut === 'fait' && correspondAuPrevu(type, prevu))));
    if (notee) {
      notee.whoop = infos;
      if (!notee.distance && distance && TYPES_REELS[notee.type]?.course) notee.distance = distance;
      change = true;
      return;
    }
    // 3. Une nouvelle séance réelle (l'étape 4 dit si elle remplit la séance prévue)
    const seance = {
      id: nouvelId(), date: jour, statut: 'ajoutee', type, duree: w.minutes, source: 'whoop', whoop: infos,
      ...(type === 'muscu' ? { zone: 'complet' } : {}),
      ...(distance && TYPES_REELS[type]?.course ? { distance, allure: Math.round(allureDe(w.minutes, distance)) } : {})
    };
    etat.seances.push(seance);
    change = true;
    if (estActivite(seance)) return; // une marche ne change rien à la semaine
    majReferencesDepuis(seance);
    semainesTouchees.add(lundiDe(jour));
  });

  // 4. Un jour où une séance était prévue : la séance Whoop devient le « réel » de cette séance
  new Set(etat.seances.filter((s) => s.source === 'whoop').map((s) => s.date)).forEach((jour) => {
    if (remplirPrevu(jour)) { semainesTouchees.add(lundiDe(jour)); change = true; }
  });

  // La suite de la semaine en cours se réorganise avec ce qui a vraiment été fait
  // (la semaine dernière compte aussi : fatigue du dimanche)
  const lundi = lundiDe(auj);
  if (semainesTouchees.has(lundi) || semainesTouchees.has(ajouterJours(lundi, -7))) reorganiser(lundi);

  // La dépense mesurée par Whoop : moyenne des journées complètes récentes
  const debut = ajouterJours(auj, -JOURS_DEPENSE_WHOOP);
  const jours = whoopDe('cycle').filter((l) => l.jour >= debut && l.jour < auj && l.donnees.fin && l.donnees.etat === 'SCORED' && l.donnees.kcal > 800);
  if (etat.profil && jours.length >= JOURS_DEPENSE_MINIMUM) {
    const derniere = jours.reduce((m, l) => (l.jour > m ? l.jour : m), '');
    const kcal = Math.round(jours.reduce((t, l) => t + l.donnees.kcal, 0) / jours.length / 10) * 10;
    const avant = etat.profil.depenseWhoop;
    if (!avant || Math.abs(avant.kcal - kcal) >= 30 || avant.jours !== jours.length) {
      // (petit écart ignoré : l'objectif ne bouge pas pour 10 kcal)
      etat.profil.depenseWhoop = { kcal, jours: jours.length, depuis: avant ? avant.depuis : auj, maj: auj, derniere };
      change = true;
    } else if (avant.derniere !== derniere) { avant.derniere = derniere; change = true; } // la mesure est toujours fraîche
  }
  return change;
}

// À la déconnexion : on retire tout ce qui vient de Whoop (promis dans la politique de confidentialité)
function retirerDonneesWhoop() {
  const avant = (etat.seances || []).length;
  etat.seances = (etat.seances || []).filter((s) => s.source !== 'whoop');
  etat.seances.forEach((s) => { delete s.whoop; });
  if (etat.profil) delete etat.profil.depenseWhoop;
  if (etat.seances.length !== avant) reorganiser(lundiDe(cleDuJour()));
  sauver();
}

// ============================================================
// Récupération basse : la séance du jour en version plus légère
// ============================================================
function seanceAAlleger(s) {
  return s && !s.legere && (s.intensite === 'intense' || s.type === 'test' || (s.type === 'cardio' && s.sorte === 'longue'));
}
function versionLegere(s, date) {
  const r = reglagesSport();
  let l;
  if (s.type === 'muscu') {
    l = { ...s, duree: Math.round((s.duree * 0.7) / 5) * 5, exercices: (s.exercices || []).map((e) => (e.series > 1 ? { ...e, series: e.series - 1 } : e)) };
  } else if (s.type === 'test') {
    l = seanceLegere(false, 0, r); // un test se fait sur des jambes fraîches : on le repousse
  } else if (s.type === 'cardio' && s.sorte === 'longue') {
    l = { ...s, duree: Math.round((s.duree * 0.7) / 5) * 5 };
  } else if (s.type === 'cardio') {
    const facile = sportFacile();
    l = { ...seanceCardio(facile === 'course' ? 'footing' : facile, r, semaineDepuisDebut(lundiDe(date))) };
    l.duree = Math.min(l.duree, 30);
  } else {
    l = { ...s };
  }
  l.id = s.id;
  l.titre = `${l.titre} · version légère`;
  l.legere = true;
  l.normale = s;
  l.pourquoi = 'Ta récupération Whoop est basse aujourd’hui : séance allégée pour récupérer sans perdre le fil.';
  return l;
}
// À l'affichage du jour : on réapplique le choix (le plan du jour a pu être reconstruit)
function appliquerChoixRecup(plan, date) {
  const choix = (plan.choixRecup || {})[date];
  const s = plan.jours[date];
  if (choix === 'legere' && seanceAAlleger(s) && !seancesDuJour(date).length) { plan.jours[date] = versionLegere(s, date); sauver(); }
}
// Le lien discret « Version légère », dans la carte de la séance du jour
function htmlVersionLegere(plan, date) {
  if (date !== cleDuJour() || seancesDuJour(date).length) return '';
  const s = plan.jours[date];
  if (s && s.legere) return '<button class="lien-discret" type="button" data-recup="normale">Revenir à la séance normale</button>';
  const recup = recuperationDu(date);
  if (!recup || recup.score >= RECUP_ALLEGER || !seanceAAlleger(s)) return '';
  return '<button class="lien-discret" type="button" data-recup="legere">Version légère</button>';
}
function brancherVersionLegere(plan, date) {
  document.querySelectorAll('[data-recup]').forEach((b) => b.addEventListener('click', () => {
    plan.choixRecup = plan.choixRecup || {};
    plan.choixRecup[date] = b.dataset.recup;
    const s = plan.jours[date];
    if (b.dataset.recup === 'legere' && seanceAAlleger(s)) plan.jours[date] = versionLegere(s, date);
    if (b.dataset.recup === 'normale' && s && s.legere) {
      plan.jours[date] = { ...s.normale, id: s.id };
      if (etat.profil.modifsSport) delete etat.profil.modifsSport[date]; // allégée avec le coach
    }
    sauver();
    afficher();
  }));
}

// ============================================================
// Le Profil : connecter / déconnecter
// ============================================================
function texteIlYA(iso) {
  if (!iso) return 'jamais';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 2) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} jours`;
}
function htmlWhoop() {
  if (!client) return '';
  const message = messageWhoop ? `<p class="${messageWhoop.erreur ? 'erreurs' : 'discret'}" role="status">${echapper(messageWhoop.texte)}</p>` : '';
  if (!synchro.compte) {
    return `<section><h2>Whoop</h2><p class="discret">Connecte-toi à ton compte (plus haut) pour relier ton Whoop.</p></section>`;
  }
  if (cacheWhoop.connecte) {
    const d = depenseWhoopValable(etat.profil);
    return `
      <section>
        <h2>Whoop</h2>
        <div class="liste">
          <div class="ligne"><span>Connecté</span><span class="valeur">mis à jour ${texteIlYA(cacheWhoop.derniereSynchro)}</span></div>
          ${d ? `<div class="ligne"><span>Dépense mesurée</span><span class="valeur">${fmt(d.kcal)} kcal par jour</span></div>` : ''}
        </div>
        <p class="discret">Tes séances, ton sommeil, ta récupération et ta dépense arrivent tout seuls.${d ? '' : ' La dépense remplacera la formule dès qu’il y aura 7 jours complets.'}</p>
        ${cacheWhoop.reconnecter ? `<p class="erreurs">Whoop demande une nouvelle autorisation. Tes données sont gardées : il suffit de l’accepter à nouveau.</p>
        <button class="bouton" type="button" id="whoop-connecter">Renouveler l’autorisation</button>` : ''}
        ${message}
        <button class="bouton secondaire" type="button" id="whoop-maj"${whoopOccupe ? ' disabled' : ''}>${whoopOccupe ? 'Mise à jour…' : 'Mettre à jour maintenant'}</button>
        <button class="lien" type="button" id="whoop-deconnecter">Déconnecter mon Whoop</button>
      </section>`;
  }
  if (cacheWhoop.connecte === null) { // pas encore vérifié sur cet appareil
    return `
      <section>
        <h2>Whoop</h2>
        <p class="discret">${whoopOccupe || !messageWhoop ? 'Vérification de ta connexion Whoop…' : 'La connexion Whoop de ton compte n’a pas pu être vérifiée.'}</p>
        ${message}
        ${whoopOccupe || !messageWhoop ? '' : '<button class="bouton secondaire" type="button" id="whoop-maj">Réessayer</button>'}
      </section>`;
  }
  return `
    <section>
      <h2>Whoop</h2>
      <p class="discret">Relie ton Whoop : tes séances (dont le padel) se notent toutes seules, ta dépense réelle remplace la formule, et ton sommeil et ta récupération apparaissent dans Suivi. Les clés Whoop restent dans ton compte Supabase, jamais sur le téléphone.</p>
      ${message}
      <button class="bouton secondaire" type="button" id="whoop-connecter">Connecter mon Whoop</button>
    </section>`;
}
function brancherWhoop() {
  const connecter = document.getElementById('whoop-connecter');
  if (connecter) connecter.addEventListener('click', async () => {
    connecter.disabled = true;
    connecter.textContent = 'Ouverture de Whoop…';
    try {
      const { url } = await appelerWhoop('connecter', { retour: location.origin + location.pathname });
      location.href = url; // la page d'autorisation de Whoop
    } catch (e) {
      messageWhoop = { texte: e.base ? `La base n’est pas prête : lance le script whoop.sql dans Supabase${e.code ? ` (code ${e.code})` : ''}.` : e.message, erreur: true };
      afficher();
    }
  });
  const maj = document.getElementById('whoop-maj');
  if (maj) maj.addEventListener('click', () => { messageWhoop = null; synchroniserWhoop(true); afficher(); });
  const deconnecter = document.getElementById('whoop-deconnecter');
  if (deconnecter) deconnecter.addEventListener('click', async () => {
    if (!await demander('Déconnecter ton Whoop ?', 'Les clés Whoop et toutes les données Whoop seront effacées de ton compte, sur tous tes appareils, y compris les séances ajoutées par Whoop. Tu pourras le reconnecter plus tard.', { oui: 'Déconnecter', danger: true })) return;
    deconnecter.disabled = true;
    try {
      await appelerWhoop('deconnecter');
      cacheWhoop = { connecte: false, lignes: [] };
      ecrireCacheWhoop();
      if (etat.profil) delete etat.profil.whoopHistorique; // à redemander si tu le reconnectes
      retirerDonneesWhoop();
      messageWhoop = { texte: 'Whoop déconnecté. Ses données ont été effacées.' };
    } catch (e) {
      messageWhoop = { texte: e.message, erreur: true };
    }
    afficher();
  });
}

// ============================================================
// Suivi : sommeil et récupération
// ============================================================
function texteMinutes(min) { return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`; }
function htmlSommeilRecuperation() {
  if (!cacheWhoop.connecte) return '';
  const auj = cleDuJour();
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(auj, -i));
  const lignes = jours.map((d) => ({ d, s: sommeilDu(d), r: recuperationDu(d) })).filter((x) => x.s || x.r);
  if (!lignes.length) return '<section class="carte"><h2>Sommeil et récupération</h2><div class="discret">Pas encore de données Whoop cette semaine</div></section>';
  const dernier = lignes[0];
  const autres = [ // en plus petit : la variabilité et la fréquence cardiaque au repos
    dernier.r && dernier.r.vfc ? `VFC ${fmt(Math.round(dernier.r.vfc))} ms` : '',
    dernier.r && dernier.r.fcRepos ? `FC repos ${fmt(dernier.r.fcRepos)}` : ''
  ].filter(Boolean);
  return `
    <section class="carte">
      <h2>Sommeil et récupération${dernier.d === auj ? '' : `, ${dateCourte(dernier.d)}`}</h2>
      <div class="chiffres-whoop">
        ${dernier.r ? `<div><span class="discret">Récupération</span><b class="recup-${couleurRecup(dernier.r.score)}">${fmt(dernier.r.score)} %</b></div>` : ''}
        ${dernier.s ? `<div><span class="discret">Sommeil</span><b>${texteMinutes(dernier.s.minutes)}</b></div>` : ''}
      </div>
      ${autres.length ? `<div class="discret">${autres.join(' · ')}</div>` : ''}
      ${htmlPli('whoop', 'Voir les 7 derniers jours', 'Sommeil et récupération, jour par jour', `<div class="liste">
        ${lignes.map(({ d, s, r }) => `<div class="ligne"><span>${d === auj ? 'Aujourd’hui' : dateCourte(d)}</span><span class="valeur">${s ? texteMinutes(s.minutes) : '–'} · ${r ? `<span class="recup-${couleurRecup(r.score)}">${fmt(r.score)} %</span>` : '–'}</span></div>`).join('')}
      </div>`)}
    </section>`;
}

// ============================================================
// Au démarrage : retour de la page Whoop, puis synchro
// ============================================================
function demarrerWhoop() {
  const params = new URLSearchParams(location.search);
  const retour = params.get('whoop');
  if (retour) {
    messageWhoop = {
      connecte: { texte: 'Whoop connecté. Récupération de tes données…' },
      annule: { texte: 'Connexion Whoop annulée.', erreur: true },
      expire: { texte: 'La demande a expiré. Recommence la connexion.', erreur: true },
      refuse: { texte: 'Connexion refusée : recommence depuis ce bouton.', erreur: true },
      erreur: { texte: 'Whoop n’a pas pu finir la connexion. Réessaie dans un moment.', erreur: true }
    }[retour] || null;
    history.replaceState(null, '', location.pathname + location.hash);
    if (retour === 'connecte') { cacheWhoop.connecte = true; cacheWhoop.reconnecter = false; ecrireCacheWhoop(); }
    afficher();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchroniserWhoop(); });
  return synchroniserWhoop(retour === 'connecte').then(() => {
    if (retour === 'connecte' && cacheWhoop.connecte) { messageWhoop = { texte: 'Whoop connecté. Tes données sont à jour.' }; rafraichirApresWhoop(); }
    // L'historique, même si la synchro a été sautée (faite il y a moins de 15 min)
    if (cacheWhoop.connecte) return importerHistoriqueWhoop();
  });
}
