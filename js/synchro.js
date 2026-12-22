// ============================================================
// synchro.js : la sauvegarde en ligne dans Supabase
// ============================================================
// Le principe :
// - Le téléphone garde toujours sa copie (localStorage) : l'appli s'ouvre vite, même sans réseau.
// - À chaque sauvegarde, on compare les données à ce qui a déjà été envoyé dans Supabase.
//   Seules les différences partent (ajouts, modifications, suppressions).
// - Si le réseau coupe, rien n'est perdu : les différences restent « en attente »
//   et repartent dès que possible (retour du réseau, réouverture de l'appli, toutes les 30 s).

const CLE_SYNCHRO = 'coach-v1-synchro';        // le compte connecté et ce qui a déjà été envoyé
const CLE_SANS_COMPTE = 'coach-v1-sans-compte'; // l'utilisateur a choisi « Continuer sans compte »

// Le lien avec Supabase (seulement si l'adresse et la clé publique sont remplies dans config.js)
const client = CONFIG_SUPABASE.url && CONFIG_SUPABASE.cle && window.supabase
  ? supabase.createClient(CONFIG_SUPABASE.url, CONFIG_SUPABASE.cle, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
  })
  : null;

// Les tables, et la colonne qui identifie chaque ligne (en plus de user_id)
const TABLES = {
  profils: null,
  lignes_repas: 'id',
  pesees: 'jour',
  plats: 'id',
  favoris: 'aliment_id',
  aliments_perso: 'id',
  seances_sport: 'id',   // le sport réellement fait
  semaines_sport: 'lundi' // les semaines de sport prévues
};
// Les tables du sport arrivent avec la V2 : tant que le script SQL n'est pas lancé,
// elles n'existent pas. On les met alors de côté (les séances restent sur le téléphone).
const TABLES_SPORT = ['seances_sport', 'semaines_sport'];
let tablesAbsentes = new Set();
function tableAbsente(erreur) {
  return erreur && (erreur.code === 'PGRST205' || erreur.code === '42P01' || /schema cache|does not exist/i.test(erreur.message || ''));
}

function lireSynchro() {
  try {
    return Object.assign({ compte: null, envoye: {} }, JSON.parse(localStorage.getItem(CLE_SYNCHRO)) || {});
  } catch (erreur) {
    return { compte: null, envoye: {} };
  }
}
let synchro = lireSynchro(); // { compte: { id, email } ou null, envoye: { 'table|clé': ligne en texte } }
function ecrireSynchro() { localStorage.setItem(CLE_SYNCHRO, JSON.stringify(synchro)); }

let connexionPerdue = false; // la session a expiré : il faut se reconnecter
let choixRecuperation = null; // première connexion : que faire des données du téléphone ?
let derniereErreur = null;   // pour afficher « La base n'est pas prête », « Hors ligne »…

function sansCompte() { return localStorage.getItem(CLE_SANS_COMPTE) === '1'; }

// Faut-il montrer l'écran de connexion ?
function besoinConnexion() {
  return !!client && !choixRecuperation && ((!synchro.compte && !sansCompte()) || connexionPerdue);
}

// ----- Les données du téléphone, découpées en lignes de tables -----
function versLignes(e, uid) {
  const lignes = {};
  const ajouter = (table, cle, ligne) => { lignes[`${table}|${cle}`] = { user_id: uid, ...ligne }; };

  ajouter('profils', '', {
    donnees: {
      profil: e.profil, theme: e.theme, poidsUnites: e.poidsUnites,
      recents: e.recents, derniereProposition: e.derniereProposition,
      flamme: e.flamme, bilanVu: e.bilanVu, tournois: e.tournois, menus: e.menus, creatine: e.creatine
    }
  });
  Object.keys(e.journal).forEach((jour) => {
    REPAS.forEach((r) => {
      (e.journal[jour][r.id] || []).forEach((l, i) => ajouter('lignes_repas', l.id, {
        id: l.id, jour, repas: r.id, ordre: i, aliment_id: l.alimentId,
        mange: l.mange ?? null, prevu: l.prevu ?? null, portion: l.portion ?? null
      }));
    });
  });
  e.pesees.forEach((p) => ajouter('pesees', p.date, { jour: p.date, kg: p.kg }));
  e.plats.forEach((p, i) => ajouter('plats', p.id, { id: p.id, ordre: i, nom: p.nom, lignes: p.lignes }));
  e.favoris.forEach((id, i) => ajouter('favoris', id, { aliment_id: id, ordre: i }));
  e.aliments.forEach((a) => ajouter('aliments_perso', a.id, { id: a.id, donnees: a }));
  if (!tablesAbsentes.has('seances_sport')) {
    (e.seances || []).forEach((s) => ajouter('seances_sport', s.id, { id: s.id, jour: s.date, donnees: s }));
  }
  if (!tablesAbsentes.has('semaines_sport')) {
    Object.entries(e.plansSport || {}).forEach(([lundi, plan]) => ajouter('semaines_sport', lundi, { lundi, donnees: plan }));
  }
  return lignes;
}

// L'inverse : les lignes de Supabase redeviennent les données de l'appli
function depuisLignes(t) {
  const e = etatVide();
  const d = (t.profils[0] && t.profils[0].donnees) || {};
  ['profil', 'theme', 'poidsUnites', 'recents', 'derniereProposition', 'flamme', 'bilanVu', 'tournois', 'menus', 'creatine'].forEach((cle) => {
    if (d[cle] !== undefined && d[cle] !== null) e[cle] = d[cle];
  });
  const nombre = (v) => (v === null || v === undefined ? null : Number(v));
  const parOrdre = (a, b) => a.ordre - b.ordre;

  t.lignes_repas.slice().sort(parOrdre).forEach((l) => {
    const jour = e.journal[l.jour] || (e.journal[l.jour] = {});
    (jour[l.repas] || (jour[l.repas] = [])).push({
      id: l.id, alimentId: l.aliment_id, mange: nombre(l.mange), prevu: nombre(l.prevu),
      ...(l.portion ? { portion: l.portion } : {})
    });
  });
  e.pesees = t.pesees.map((p) => ({ date: p.jour, kg: Number(p.kg) })).sort((a, b) => a.date.localeCompare(b.date));
  e.plats = t.plats.slice().sort(parOrdre).map((p) => ({ id: p.id, nom: p.nom, lignes: p.lignes }));
  e.favoris = t.favoris.slice().sort(parOrdre).map((f) => f.aliment_id);
  e.aliments = t.aliments_perso.map((a) => a.donnees);
  // Tables du sport absentes (script pas encore lancé) : on garde ce qui est sur le téléphone
  e.seances = t.seances_sport ? t.seances_sport.map((l) => l.donnees).sort((a, b) => a.date.localeCompare(b.date)) : (etat.seances || []);
  e.plansSport = t.semaines_sport ? Object.fromEntries(t.semaines_sport.map((l) => [String(l.lundi).slice(0, 10), l.donnees])) : (etat.plansSport || {});
  return e;
}

// Ce qui reste à envoyer : lignes nouvelles ou modifiées, et lignes supprimées
function differences(actuelles) {
  const aEnvoyer = Object.keys(actuelles).filter((cle) => JSON.stringify(actuelles[cle]) !== synchro.envoye[cle]);
  const aSupprimer = Object.keys(synchro.envoye).filter((cle) => !(cle in actuelles));
  return { aEnvoyer, aSupprimer };
}

function nombreEnAttente() {
  if (!client || !synchro.compte) return 0;
  const { aEnvoyer, aSupprimer } = differences(versLignes(etat, synchro.compte.id));
  return aEnvoyer.length + aSupprimer.length;
}

// ----- Envoyer les différences -----
let minuteur = null;
let envoiEnCours = null;
let relancer = false;

// Appelée par sauver() : on attend un instant pour regrouper les changements rapides (frappe au clavier)
function planifierSynchro() {
  if (!client || !synchro.compte) return;
  clearTimeout(minuteur);
  minuteur = setTimeout(envoyer, 800);
  majIndicateur();
}

function envoyer() {
  if (!client || !synchro.compte) return Promise.resolve();
  if (envoiEnCours) { relancer = true; return envoiEnCours; }
  envoiEnCours = (async () => {
    const uid = synchro.compte.id;
    const actuelles = versLignes(etat, uid);
    const { aEnvoyer, aSupprimer } = differences(actuelles);
    const parTable = (cles) => cles.reduce((groupes, cle) => {
      const table = cle.split('|')[0];
      (groupes[table] || (groupes[table] = [])).push(cle);
      return groupes;
    }, {});

    // Ajouts et modifications (upsert : ajoute la ligne, ou la remplace si elle existe déjà)
    for (const [table, cles] of Object.entries(parTable(aEnvoyer))) {
      const colonne = TABLES[table];
      const { error } = await client.from(table)
        .upsert(cles.map((c) => actuelles[c]), { onConflict: colonne ? `user_id,${colonne}` : 'user_id' });
      if (error && TABLES_SPORT.includes(table) && tableAbsente(error)) { tablesAbsentes.add(table); continue; }
      if (error) throw error;
      cles.forEach((c) => { synchro.envoye[c] = JSON.stringify(actuelles[c]); });
      ecrireSynchro(); // on garde ce qui est déjà parti, même si la suite échoue
    }
    // Suppressions
    for (const [table, cles] of Object.entries(parTable(aSupprimer))) {
      const valeurs = cles.map((c) => c.slice(table.length + 1));
      const { error } = await client.from(table).delete().eq('user_id', uid).in(TABLES[table], valeurs);
      if (error && TABLES_SPORT.includes(table) && tableAbsente(error)) { tablesAbsentes.add(table); continue; }
      if (error) throw error;
      cles.forEach((c) => { delete synchro.envoye[c]; });
      ecrireSynchro();
    }
    derniereErreur = null;
  })()
    .catch((erreur) => { derniereErreur = erreur; })
    .finally(() => {
      envoiEnCours = null;
      majIndicateur();
      if (relancer) { relancer = false; planifierSynchro(); }
    });
  return envoiEnCours;
}

// ----- Recevoir les données du compte -----
async function lireTable(table) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) { // Supabase renvoie 1 000 lignes au plus à la fois
    const { data, error } = await client.from(table).select('*').range(debut, debut + 999);
    if (error && TABLES_SPORT.includes(table) && tableAbsente(error)) { tablesAbsentes.add(table); return null; }
    if (error) throw error;
    lignes.push(...data);
    if (data.length < 1000) return lignes;
  }
}

async function lireCompte() {
  const noms = Object.keys(TABLES);
  const resultats = await Promise.all(noms.map(lireTable));
  return Object.fromEntries(noms.map((nom, i) => [nom, resultats[i]]));
}

// Remplace les données du téléphone par celles du compte (après avoir envoyé ce qui attendait)
async function recevoir() {
  if (!client || !synchro.compte) return;
  tablesAbsentes = new Set(); // on revérifie : le script SQL a peut-être été lancé depuis
  await envoyer();
  if (derniereErreur || nombreEnAttente()) return; // on ne remplace jamais des changements pas encore envoyés
  try {
    const t = await lireCompte();
    if (nombreEnAttente()) return; // un changement est arrivé pendant la lecture : on réessaiera plus tard
    adopter(depuisLignes(t));
  } catch (erreur) {
    derniereErreur = erreur;
    majIndicateur();
  }
}

// Prend ces données comme celles du téléphone, et note qu'elles sont toutes dans le compte
function adopter(nouvelEtat) {
  const avant = JSON.stringify(versLignes(etat, synchro.compte.id));
  etat = nouvelEtat;
  if (etat.profil) etat.profil = migrerProfil(etat.profil);
  // Une première installation en cours n'a plus lieu d'être si le compte apporte un profil
  if (etat.profil && installation && installation.nouveau) installation = null;
  const lignes = versLignes(etat, synchro.compte.id);
  synchro.envoye = Object.fromEntries(Object.entries(lignes).map(([c, l]) => [c, JSON.stringify(l)]));
  ecrireSynchro();
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat));
  appliquerTheme();
  majIndicateur();
  // On redessine seulement si quelque chose a changé, et jamais pendant une saisie
  // La flamme du jour compte aussi sur ce téléphone (les données du compte peuvent dater d'hier)
  const flammeChangee = majFlamme();
  if (flammeChangee) sauver();
  const enSaisie = document.getElementById('feuille').open || document.activeElement?.matches('input, select, textarea');
  if ((JSON.stringify(lignes) !== avant || flammeChangee) && !enSaisie) afficher();
}

// ----- Après la connexion : à qui sont les données du téléphone ? -----
function telephoneVide(e) {
  return !e.profil && !e.pesees.length && !(e.seances || []).length && !e.plats.length && !e.aliments.length && !e.favoris.length
    && !Object.values(e.journal).some((jour) => REPAS.some((r) => (jour[r.id] || []).length));
}

async function apresConnexion(user) {
  // Un autre compte que celui d'avant : la copie Whoop de ce téléphone n'est pas la sienne
  if (synchro.compte && synchro.compte.id !== user.id) oublierWhoopIci();
  connexionPerdue = false;
  localStorage.removeItem(CLE_SANS_COMPTE);
  const compte = { id: user.id, email: user.email };

  // Ce téléphone est déjà lié à ce compte : on synchronise simplement
  if (synchro.compte && synchro.compte.id === user.id) {
    synchro.compte = compte;
    ecrireSynchro();
    afficher();
    return recevoir();
  }

  // Première connexion sur ce téléphone (ou autre compte) : on regarde ce qu'il y a de chaque côté
  const t = await lireCompte();
  const etatCompte = depuisLignes(t);
  const compteVide = telephoneVide(etatCompte);
  const vide = telephoneVide(etat);

  if (vide) { // téléphone vide : on prend simplement le contenu du compte
    synchro = { compte, envoye: {} };
    adopter(etatCompte);
    afficher();
  } else {
    // Le téléphone a des données : on demande avant de toucher à quoi que ce soit
    choixRecuperation = { compte, etatCompte, compteVide, lignesCompte: versLignes(etatCompte, user.id) };
    history.replaceState(null, '', '#aujourdhui');
    afficher();
  }
}

// Choix fait sur l'écran de récupération
function envoyerDonneesTelephone() {
  // Le compte devient la copie du téléphone : ce qui n'existe que dans le compte sera supprimé
  const { compte, lignesCompte } = choixRecuperation;
  choixRecuperation = null;
  synchro = {
    compte,
    envoye: Object.fromEntries(Object.entries(lignesCompte)
      .filter(([cle]) => cle !== 'profils|') // le profil sera toujours renvoyé
      .map(([c, l]) => [c, JSON.stringify(l)]))
  };
  ecrireSynchro();
  afficher();
  return envoyer().then(verifierWhoopApresConnexion);
}

function garderDonneesCompte() {
  const { compte, etatCompte } = choixRecuperation;
  choixRecuperation = null;
  synchro = { compte, envoye: {} };
  adopter(etatCompte);
  afficher();
  return verifierWhoopApresConnexion();
}

// ----- Déconnexion -----
async function seDeconnecter() {
  await envoyer();
  const reste = nombreEnAttente();
  const message = reste
    ? `${reste} changement${reste > 1 ? 's' : ''} n’${reste > 1 ? 'ont' : 'a'} pas encore pu être envoyé${reste > 1 ? 's' : ''} (pas de réseau ?). Ils seront perdus.`
    : 'Tes données restent dans ton compte et reviendront à ta prochaine connexion. Elles seront retirées de ce téléphone.';
  if (!await demander('Se déconnecter ?', message, { oui: 'Me déconnecter', danger: !!reste })) return;
  await client.auth.signOut({ scope: 'local' }); // marche aussi sans réseau
  quitterCompte();
}

function quitterCompte() {
  synchro = { compte: null, envoye: {} };
  ecrireSynchro();
  choixRecuperation = null;
  modeConnexion = 'connexion';
  messageConnexion = '';
  localStorage.removeItem(CLE_STOCKAGE);
  oublierWhoopIci(); // la copie de ce téléphone seulement : Whoop reste relié au compte
  oublierChatIci(); // la conversation reste dans le compte
  etat = etatVide();
  installation = null;
  appliquerTheme();
  history.replaceState(null, '', '#aujourdhui');
  afficher();
}

// ----- Indicateur « Synchronisé » dans le Profil -----
function texteSynchro() {
  if (!synchro.compte) return '';
  const n = nombreEnAttente();
  if (derniereErreur) {
    const code = derniereErreur.code || '';
    if (['42P01', 'PGRST205', '42501', 'PGRST301'].includes(code)) return 'La base n’est pas prête : le script SQL a-t-il été lancé dans Supabase ?';
    if (!navigator.onLine || /fetch|network/i.test(derniereErreur.message || '')) return `Hors ligne : ${n} changement${n > 1 ? 's' : ''} en attente. Ils partiront au retour du réseau.`;
    return `Envoi impossible pour l’instant (${derniereErreur.message}). ${n} changement${n > 1 ? 's' : ''} en attente.`;
  }
  if (envoiEnCours || n) return `${n} changement${n > 1 ? 's' : ''} en attente…`;
  return 'Synchronisé';
}

function majIndicateur() {
  const zone = document.getElementById('etat-synchro');
  if (zone) zone.textContent = texteSynchro();
}

// ----- Démarrage -----
async function demarrerSynchro() {
  if (!client) return;

  client.auth.onAuthStateChange((evenement) => {
    // Lien « mot de passe oublié » : on demande le nouveau mot de passe
    if (evenement === 'PASSWORD_RECOVERY') setTimeout(() => { modeConnexion = 'nouveau'; connexionPerdue = true; afficher(); });
  });

  const { data, error } = await client.auth.getSession();
  if (data.session) {
    if (modeConnexion !== 'nouveau') await apresConnexion(data.session.user).catch((erreur) => { derniereErreur = erreur; majIndicateur(); });
  } else if (!error && synchro.compte) {
    connexionPerdue = true; // la session a expiré : il faut se reconnecter (les données restent sur le téléphone)
    afficher();
  }

  // On réessaie d'envoyer dès que possible
  window.addEventListener('online', () => envoyer());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && synchro.compte && !connexionPerdue) recevoir();
  });
  setInterval(() => { if (synchro.compte && nombreEnAttente()) envoyer(); }, 30000);
}
