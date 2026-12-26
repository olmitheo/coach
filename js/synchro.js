// ============================================================
// synchro.js : la sauvegarde en ligne dans Supabase
// ============================================================
// Le principe :
// - Le téléphone garde toujours sa copie (localStorage) : l'appli s'ouvre vite, même sans réseau.
// - À chaque sauvegarde, on compare les données à ce qui a déjà été envoyé dans Supabase.
//   Seules les différences partent (ajouts, modifications, suppressions).
// - Avant d'envoyer, on relit le compte : si un autre appareil l'a changé entre-temps, les deux
//   versions sont réunies (fusionner). Un appareil resté en arrière n'écrase donc plus les autres.
// - Une copie du téléphone vide ou abîmée n'efface jamais le compte : on la recharge depuis le compte.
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
    return Object.assign({ compte: null, envoye: {}, refusees: {} }, JSON.parse(localStorage.getItem(CLE_SYNCHRO)) || {});
  } catch (erreur) {
    return { compte: null, envoye: {}, refusees: {} };
  }
}
let synchro = lireSynchro(); // { compte: { id, email } ou null, envoye: { 'table|clé': ligne en texte } }
function ecrireSynchro() { ecrireLocal(CLE_SYNCHRO, JSON.stringify(synchro)); }

// La copie du téléphone a disparu ou est abîmée alors qu'un compte est relié : on note qu'il faut
// la recharger. Tant que ce n'est pas fait, rien ne part vers le compte.
if (copieAbimee && synchro.compte) {
  synchro.envoye = {};
  synchro.aRecharger = true;
  ecrireSynchro();
}

// L'heure du dernier geste (toucher, frappe) suivi d'une sauvegarde sur ce téléphone.
// Les calculs automatiques à l'ouverture (flamme, Whoop…) ne comptent pas comme un geste.
const CLE_GESTE = 'coach-v1-geste';
let dernierToucher = 0;
['click', 'input', 'change'].forEach((type) => document.addEventListener(type, () => { dernierToucher = Date.now(); }, true));
function noterGeste() {
  if (Date.now() - dernierToucher < 5000) ecrireLocal(CLE_GESTE, new Date().toISOString());
}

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
      flamme: e.flamme, bilanVu: e.bilanVu, tournois: e.tournois, menus: e.menus, creatine: e.creatine, depart: e.depart || undefined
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
  ['profil', 'theme', 'poidsUnites', 'recents', 'derniereProposition', 'flamme', 'bilanVu', 'tournois', 'menus', 'creatine', 'depart'].forEach((cle) => {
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
  const aEnvoyer = Object.keys(actuelles).filter((cle) => JSON.stringify(actuelles[cle]) !== synchro.envoye[cle]
    && JSON.stringify(actuelles[cle]) !== synchro.refusees[cle]);
  const aSupprimer = Object.keys(synchro.envoye).filter((cle) => !(cle in actuelles));
  return { aEnvoyer, aSupprimer };
}

function nombreEnAttente() {
  if (!client || !synchro.compte) return 0;
  const { aEnvoyer, aSupprimer } = differences(versLignes(etat, synchro.compte.id));
  return aEnvoyer.length + aSupprimer.length;
}

// ----- Réunir deux versions -----
// Trois versions : « base » (la dernière que ce téléphone et le compte avaient en commun),
// « compte » (ce que le compte contient maintenant) et « ici » (ce téléphone).
// Changé d'un seul côté : on prend ce côté. Changé des deux : le plus récent gagne.
function texteTrie(v) {
  if (Array.isArray(v)) return `[${v.map((x) => texteTrie(x === undefined ? null : x)).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${texteTrie(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
const memeContenu = (a, b) => texteTrie(a) === texteTrie(b);
const estObjet = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const listeDeTextes = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
// Ces blocs n'ont de sens qu'entiers : jamais une moitié de chaque appareil
const BLOCS_ENTIERS = /^(flamme|menus\.semaines\.[^.]+\.[^.]+|menus\.ajust\.[^.]+|profil\.(parcours|pause|reprise|modifsSport|depenseWhoop|depenseAjustee|cibleChoisie|debut|epreuve|liens|coachMatin))$/;

function fusionner(base, compte, ici, iciRecent, chemin = '') {
  if (chemin === 'depart') return quandDepart(ici) > quandDepart(compte) ? ici : compte || ici;
  if (memeContenu(ici, base)) return compte;
  if (memeContenu(compte, base) || memeContenu(ici, compte)) return ici;
  if (chemin === 'profil' && !compte) return base ? compte : ici; // remis à zéro depuis un autre appareil
  if (chemin === 'profil' && !ici) return base ? ici : compte;
  if (chemin === 'flamme') {
    if (!compte || !ici) return compte || ici;
    if (ici.dernier !== compte.dernier) return (ici.dernier || '') > (compte.dernier || '') ? ici : compte;
    return ici.serie > compte.serie ? ici : compte;
  }
  // Une semaine de menus créée toute seule des deux côtés : celle du compte reste
  if (/^menus\.semaines\./.test(chemin) && base === undefined) return compte === undefined ? ici : compte;
  if (listeDeTextes(compte) && listeDeTextes(ici)) { // jours de tournoi, créatine… : on réunit les ajouts et les retraits
    const avant = listeDeTextes(base) ? base : [];
    return compte.filter((x) => ici.includes(x) || !avant.includes(x)).concat(ici.filter((x) => !compte.includes(x) && !avant.includes(x)));
  }
  if (estObjet(compte) && estObjet(ici) && !BLOCS_ENTIERS.test(chemin)) {
    const b = estObjet(base) ? base : {};
    const resultat = {};
    new Set([...Object.keys(compte), ...Object.keys(ici)]).forEach((cle) => {
      const v = fusionner(b[cle], compte[cle], ici[cle], iciRecent, chemin ? `${chemin}.${cle}` : cle);
      if (v !== undefined) resultat[cle] = v;
    });
    return resultat;
  }
  return iciRecent ? ici : compte;
}

// « Recommencer l'installation » fait d'un seul côté : ce côté gagne en entier pour ce qui a été effacé.
// Sans ça, un appareil resté en arrière ramènerait l'ancienne flamme ou d'anciens repas.
const quandDepart = (d) => (d && d.quand) || '';
const TABLES_EFFACEES = ['lignes_repas', 'pesees', 'seances_sport', 'semaines_sport'];
function coteDuDepart(base, compte, ici) { // les « donnees » du profil de chaque côté
  const [b, c, i] = [base, compte, ici].map((d) => quandDepart(d && d.depart));
  if (c > i) return 'compte';
  return i > c && i !== b ? 'ici' : null; // i === b : le départ était déjà connu du compte
}

// Réunit toutes les lignes. Renvoie { 'table|clé': ligne }.
function fusionnerLignes(base, compte, ici, iciRecent) {
  const resultat = {};
  const sansOrdre = (l) => (l ? { ...l, ordre: undefined } : l);
  const profil = (lignes) => lignes['profils|'] && lignes['profils|'].donnees;
  const depart = coteDuDepart(profil(base), profil(compte), profil(ici));
  new Set([...Object.keys(compte), ...Object.keys(ici)]).forEach((cle) => {
    const [b, c, i] = [base[cle], compte[cle], ici[cle]];
    let choix;
    if (depart && (cle === 'profils|' || TABLES_EFFACEES.includes(cle.split('|')[0]))) choix = depart === 'ici' ? i : c;
    else if (cle === 'profils|') {
      choix = c && i ? { ...i, donnees: fusionner(b && b.donnees, c.donnees, i.donnees, iciRecent) } : c || i;
    } else if (memeContenu(sansOrdre(i), sansOrdre(b))) {
      choix = c && i && i.ordre !== b.ordre ? { ...c, ordre: i.ordre } : c;
    } else if (memeContenu(sansOrdre(c), sansOrdre(b))) choix = i;
    else if (!c || !i) choix = synchro.effacementVoulu ? i : c || i; // supprimé d'un côté, modifié de l'autre : on ne perd rien
    else if (cle.startsWith('semaines_sport|')) choix = b && iciRecent ? i : c; // souvent recalculées toutes seules
    else choix = i;
    if (choix) resultat[cle] = choix;
  });
  return resultat;
}
function lignesVersTables(lignes) {
  const t = Object.fromEntries(Object.keys(TABLES).map((nom) => [nom, tablesAbsentes.has(nom) ? null : []]));
  Object.entries(lignes).forEach(([cle, l]) => { const table = t[cle.split('|')[0]]; if (table) table.push(l); });
  return t;
}
// Les lignes lues dans le compte, écrites comme celles du téléphone (pour pouvoir les comparer)
function lignesDuCompte(t) {
  const e = depuisLignes(t);
  if (e.profil) e.profil = migrerProfil(e.profil);
  return versLignes(e, synchro.compte.id);
}
function lignesDeBase() {
  return Object.fromEntries(Object.entries(synchro.envoye).map(([cle, texte]) => [cle, JSON.parse(texte)]));
}
function gestePlusRecent(ligneProfil) {
  synchro.majCompte = (ligneProfil && ligneProfil.donnees && ligneProfil.donnees.maj) || '';
  return (localStorage.getItem(CLE_GESTE) || '') > synchro.majCompte;
}
function datePlusRecente() {
  const ici = localStorage.getItem(CLE_GESTE) || '';
  return ici > (synchro.majCompte || '') ? ici : synchro.majCompte || '';
}
// Le téléphone est vide alors que le compte ne l'est pas, et personne n'a demandé d'effacer
function aRecharger() {
  return !!synchro.aRecharger || (telephoneVide(etat) && !Object.keys(etat.plansSport || {}).length && !synchro.effacementVoulu
    && Object.keys(synchro.envoye).some((cle) => cle !== 'profils|' || JSON.parse(synchro.envoye[cle]).donnees.profil));
}

// ----- Envoyer les différences -----
let minuteur = null;
let envoiEnCours = null;
let receptionEnCours = null;
let relancer = false;
let relireTout = false; // un autre appareil a recommencé l'installation : on relit le compte avant tout envoi
const LOT_ENVOI = 200;       // lignes par envoi
const LOT_SUPPRESSION = 100; // les identifiants partent dans l'adresse, qui ne doit pas être trop longue
function enLots(liste, taille) {
  const lots = [];
  for (let i = 0; i < liste.length; i += taille) lots.push(liste.slice(i, i + taille));
  return lots;
}
// La base refuse cette ligne (valeur impossible) : inutile de la renvoyer, et elle ne doit pas bloquer les autres
function ligneRefusee(erreur) { return /^(22|23)/.test(String(erreur.code || '')); }

// Appelée par sauver() : on attend un instant pour regrouper les changements rapides (frappe au clavier)
function planifierSynchro() {
  if (!client || !synchro.compte) return;
  clearTimeout(minuteur);
  minuteur = setTimeout(envoyer, 800);
  majIndicateur();
}

function envoyer() {
  if (!client || !synchro.compte) return Promise.resolve();
  if (receptionEnCours) { relancer = true; return receptionEnCours; }
  if (envoiEnCours) { relancer = true; return envoiEnCours; }
  if (aRecharger() || (synchro.effacementVoulu && !synchro.effacementLu)) return recevoir(); // avant d'effacer : tout ce que le compte contient
  envoiEnCours = envoyerDifferences()
    .then(() => { derniereErreur = null; })
    .catch((erreur) => { derniereErreur = erreur; })
    .finally(() => {
      envoiEnCours = null;
      majIndicateur();
      if (relireTout) { relireTout = false; relancer = false; return recevoir(); }
      if (relancer) { relancer = false; planifierSynchro(); }
    });
  return envoiEnCours;
}

async function envoyerDifferences() {
  const uid = synchro.compte.id;
  // Avant d'envoyer, on relit la ligne du profil : un autre appareil l'a peut-être changée, ou a tout recommencé
  const prevu = differences(versLignes(etat, uid));
  if (prevu.aEnvoyer.length || prevu.aSupprimer.length) {
    const { data, error } = await client.from('profils').select('*').eq('user_id', uid);
    if (error) throw error;
    if (!synchro.compte || synchro.compte.id !== uid) return;
    if (data[0] && quandDepart((data[0].donnees || {}).depart) > quandDepart(etat.depart)) { relireTout = true; return; }
    if (data[0]) reunirProfil(data[0]);
  }
  const actuelles = versLignes(etat, uid);
  const { aEnvoyer, aSupprimer } = differences(actuelles);
  const parTable = (cles) => cles.reduce((groupes, cle) => {
    const table = cle.split('|')[0];
    (groupes[table] || (groupes[table] = [])).push(cle);
    return groupes;
  }, {});
  const noter = (c) => { synchro.envoye[c] = JSON.stringify(actuelles[c]); delete synchro.refusees[c]; };

  // Ajouts et modifications (upsert : ajoute la ligne, ou la remplace si elle existe déjà)
  for (const [table, toutes] of Object.entries(parTable(aEnvoyer))) {
    const options = { onConflict: TABLES[table] ? `user_id,${TABLES[table]}` : 'user_id' };
    // « maj » : la date du changement, pour savoir quel appareil est le plus récent
    const ligne = (c) => (table === 'profils'
      ? { ...actuelles[c], donnees: { ...actuelles[c].donnees, maj: datePlusRecente() } }
      : actuelles[c]);
    for (const cles of enLots(toutes, LOT_ENVOI)) {
      const { error } = await client.from(table).upsert(cles.map(ligne), options);
      if (error && TABLES_SPORT.includes(table) && tableAbsente(error)) { tablesAbsentes.add(table); break; }
      if (error && !ligneRefusee(error)) throw error;
      if (!error) cles.forEach(noter);
      else { // une ligne est refusée : on les envoie une par une, et on met la mauvaise de côté
        for (const c of cles) {
          const { error: e } = await client.from(table).upsert([ligne(c)], options);
          if (!e) noter(c);
          else if (ligneRefusee(e)) synchro.refusees[c] = JSON.stringify(actuelles[c]);
          else throw e;
        }
      }
      ecrireSynchro(); // on garde ce qui est déjà parti, même si la suite échoue
    }
  }
  // Suppressions
  for (const [table, toutes] of Object.entries(parTable(aSupprimer))) {
    if (!TABLES[table]) continue; // la ligne du profil ne se supprime jamais
    for (const cles of enLots(toutes, LOT_SUPPRESSION)) {
      const valeurs = cles.map((c) => c.slice(table.length + 1));
      const { error } = await client.from(table).delete().eq('user_id', uid).in(TABLES[table], valeurs);
      if (error && TABLES_SPORT.includes(table) && tableAbsente(error)) { tablesAbsentes.add(table); break; }
      if (error) throw error;
      cles.forEach((c) => { delete synchro.envoye[c]; });
      ecrireSynchro();
    }
  }
  if (synchro.effacementVoulu) { delete synchro.effacementVoulu; delete synchro.effacementLu; ecrireSynchro(); }
}

// Le profil du compte a changé depuis la dernière fois : on réunit les deux
function reunirProfil(ligneCompte) {
  const compte = lignesDuCompte({ ...lignesVersTables({}), profils: [ligneCompte] })['profils|'];
  const base = synchro.envoye['profils|'] ? JSON.parse(synchro.envoye['profils|']) : undefined;
  const iciRecent = gestePlusRecent(ligneCompte);
  if (memeContenu(compte, base)) return;
  const ici = versLignes(etat, synchro.compte.id)['profils|'];
  const d = coteDuDepart(base && base.donnees, compte.donnees, ici.donnees) === 'ici' ? ici.donnees
    : fusionner(base && base.donnees, compte.donnees, ici.donnees, iciRecent);
  synchro.envoye['profils|'] = JSON.stringify(compte);
  const change = !memeContenu(d, ici.donnees);
  Object.assign(etat, d);
  ecrireSynchro();
  ecrireLocal(CLE_STOCKAGE, JSON.stringify(etat));
  if (change) { appliquerTheme(); if (!saisieEnCours()) afficher(); }
}

// ----- Recevoir les données du compte -----
async function lireTable(table) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) { // Supabase renvoie 1 000 lignes au plus à la fois
    let demande = client.from(table).select('*');
    if (TABLES[table]) demande = demande.order(TABLES[table]); // toujours le même ordre : aucune ligne oubliée d'une page à l'autre
    const { data, error } = await demande.range(debut, debut + 999);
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

// Lit le compte, le réunit avec ce téléphone, puis envoie ce qui manque au compte
async function recevoir() {
  if (!client || !synchro.compte) return;
  if (receptionEnCours) return receptionEnCours;
  receptionEnCours = (async () => {
    if (envoiEnCours) await envoiEnCours;
    const uid = synchro.compte && synchro.compte.id;
    if (!uid) return;
    tablesAbsentes = new Set(); // on revérifie : le script SQL a peut-être été lancé depuis
    const t = await lireCompte();
    if (!synchro.compte || synchro.compte.id !== uid) return; // déconnecté pendant la lecture
    const compte = lignesDuCompte(t);
    const ici = versLignes(etat, uid);
    if (aRecharger()) { // copie du téléphone perdue : le compte fait foi, on garde seulement les ajouts
      delete ici['profils|'];
      synchro.envoye = {};
    }
    const lignes = fusionnerLignes(lignesDeBase(), compte, ici, gestePlusRecent(t.profils[0]));
    delete synchro.aRecharger;
    if (synchro.effacementVoulu) synchro.effacementLu = true;
    synchro.envoye = Object.fromEntries(Object.entries(compte).map(([c, l]) => [c, JSON.stringify(l)]));
    adopter(depuisLignes(lignesVersTables(lignes)));
    derniereErreur = null;
  })()
    .catch((erreur) => { derniereErreur = erreur; })
    .finally(() => { receptionEnCours = null; majIndicateur(); });
  await receptionEnCours;
  const suite = relancer || nombreEnAttente();
  relancer = false;
  if (suite && !derniereErreur) return envoyer(); // en cas d'erreur : nouvel essai toutes les 30 s
}

function saisieEnCours() {
  return document.getElementById('feuille').open || !!document.activeElement?.matches('input, select, textarea');
}

// Prend ces données comme celles du téléphone. synchro.envoye dit déjà ce que le compte contient.
function adopter(nouvelEtat) {
  const avant = versLignes(etat, synchro.compte.id);
  if (nouvelEtat.profil) nouvelEtat.profil = migrerProfil(nouvelEtat.profil);
  const change = !memeContenu(versLignes(nouvelEtat, synchro.compte.id), avant);
  if (change) etat = nouvelEtat; // rien de neuf : on garde l'objet en cours, l'écran s'en sert peut-être
  // Une première installation en cours n'a plus lieu d'être si le compte apporte un profil
  if (etat.profil && installation && installation.nouveau) installation = null;
  ecrireSynchro();
  ecrireLocal(CLE_STOCKAGE, JSON.stringify(etat));
  appliquerTheme();
  majIndicateur();
  // La flamme du jour compte aussi sur ce téléphone (les données du compte peuvent dater d'hier)
  const flammeChangee = majFlamme();
  if (flammeChangee) sauver();
  // On redessine seulement si quelque chose a changé, et jamais pendant une saisie
  if ((change || flammeChangee) && !saisieEnCours()) afficher();
}

// ----- Après la connexion : à qui sont les données du téléphone ? -----
function telephoneVide(e) {
  return !e.profil && !e.pesees.length && !(e.seances || []).length && !e.plats.length && !e.aliments.length && !e.favoris.length
    && !Object.values(e.journal).some((jour) => REPAS.some((r) => (jour[r.id] || []).length));
}

// Ce que le compte contient déjà, au format de synchro.envoye
function toutEnvoye(e, uid) {
  return Object.fromEntries(Object.entries(versLignes(e, uid)).map(([c, l]) => [c, JSON.stringify(l)]));
}

async function apresConnexion(user) {
  // Un autre compte que celui d'avant : la copie Whoop de ce téléphone n'est pas la sienne
  if (synchro.compte && synchro.compte.id !== user.id) {
    oublierWhoopIci();
    await desabonnerCeTelephone(); // et ses rappels ne doivent plus arriver ici
  }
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
    synchro = { compte, envoye: toutEnvoye(etatCompte, compte.id), refusees: {} };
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
    envoye: Object.fromEntries(Object.entries(lignesCompte).map(([c, l]) => [c, JSON.stringify(l)])),
    refusees: {},
    effacementVoulu: true, // le choix vient d'être confirmé
    effacementLu: true
  };
  ecrireSynchro();
  afficher();
  return envoyer().then(verifierWhoopApresConnexion);
}

function garderDonneesCompte() {
  const { compte, etatCompte } = choixRecuperation;
  choixRecuperation = null;
  synchro = { compte, envoye: toutEnvoye(etatCompte, compte.id), refusees: {} };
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
  const seance = localStorage.getItem(CLE_SEANCE_EN_COURS) ? '\n\nTa séance en cours, pas encore enregistrée, sera effacée.' : '';
  if (!await demander('Se déconnecter ?', message + seance, { oui: 'Me déconnecter', danger: !!(reste || seance) })) return;
  // Les rappels d'abord : il faut encore être connecté pour effacer la ligne de ce téléphone
  const rappels = await desabonnerCeTelephone();
  if (!rappels.ligne && !rappels.navigateur
    && !await demander('Rappels pas coupés', 'Ce téléphone n’a pas pu être désabonné des notifications (pas de réseau ?). Si tu te déconnectes maintenant, des rappels peuvent encore arriver.', { oui: 'Me déconnecter quand même', danger: true })) return;
  await client.auth.signOut({ scope: 'local' }); // marche aussi sans réseau
  quitterCompte();
}

function quitterCompte() {
  synchro = { compte: null, envoye: {}, refusees: {} };
  localStorage.removeItem(CLE_GESTE);
  ecrireSynchro();
  choixRecuperation = null;
  modeConnexion = 'connexion';
  messageConnexion = '';
  localStorage.removeItem(CLE_STOCKAGE);
  localStorage.removeItem(CLE_SEANCE_EN_COURS); // une séance commencée appartient au compte qu'on quitte
  localStorage.removeItem(CLE_SIGNATURE_NOTIF); // à la prochaine connexion, les rappels seront reprogrammés
  clearTimeout(minuterieNotif);
  messageNotif = '';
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
  const refusees = Object.keys(synchro.refusees).filter((cle) => synchro.refusees[cle]).length;
  if (!envoiEnCours && !n && refusees) return `Synchronisé, sauf ${refusees} donnée${refusees > 1 ? 's' : ''} refusée${refusees > 1 ? 's' : ''} par la base (valeur impossible). Elle${refusees > 1 ? 's restent' : ' reste'} sur ce téléphone.`;
  if (envoiEnCours || n) return `${n} changement${n > 1 ? 's' : ''} en attente…`;
  return 'Synchronisé';
}

function majIndicateur() {
  const zone = document.getElementById('etat-synchro');
  if (zone) zone.textContent = texteSynchro();
  const apercu = document.querySelector('[data-pli="p-compte"] .pli-noms'); // la ligne « Compte », même fermée
  if (apercu && synchro.compte) apercu.textContent = texteSynchro();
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
  setInterval(() => { if (synchro.compte && !connexionPerdue && (nombreEnAttente() || aRecharger())) envoyer(); }, 30000);
}
