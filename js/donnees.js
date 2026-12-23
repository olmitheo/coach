// ============================================================
// donnees.js : où l'appli range ses informations, et petits outils
// ============================================================
// Tout est gardé dans le téléphone (localStorage), sous une seule clé.
// Si l'utilisateur est connecté, synchro.js envoie aussi chaque changement dans Supabase.

const CLE_STOCKAGE = 'coach-v1';

function etatVide() {
  return {
    profil: null,      // âge, sexe, taille, poids, objectif...
    theme: 'blanc',    // 'blanc', 'nuit', 'ciel', 'sapin' ou 'menthe'
    aliments: [],      // les aliments créés par l'utilisateur
    journal: {},       // les repas, rangés par jour : { '2026-12-17': { dejeuner: [...] } }
    pesees: [],        // [{ date: '2026-12-17', kg: 87.8 }]
    favoris: [],       // identifiants des aliments favoris
    recents: [],       // derniers aliments ajoutés : [{ alimentId, unite, nombre }]
    plats: [],         // plats enregistrés : [{ id, nom, lignes: [{ alimentId, mange, portion }] }]
    poidsUnites: {},   // poids d'unité modifiés : { 'c22000|oeuf': 60 }
    derniereProposition: null, // date de la dernière proposition d'ajustement (une par semaine)
    flamme: null,      // { serie, record, jokers, dernier: date, message } : les jours d'affilée
    bilanVu: null,     // le dimanche où le bilan a été ouvert (la carte disparaît d'Aujourd'hui)
    tournois: [],      // les jours de tournoi de padel : ['2026-12-19', ...]
    creatine: null,    // { suivie: true, jours: ['2026-12-21', ...] } : les jours où elle a été prise
    depart: null,      // le dernier « Recommencer l'installation » : { date, quand, garde } (voir recommencer.js)
    menus: null,       // les menus de la semaine, les avis, les courses (voir menus.js)
    plansSport: {},    // les semaines prévues : { lundi: { jours: { date: séance }, genere } }
    seances: []        // le réel : ce qui a vraiment été fait [{ id, date, statut, type, duree, ... }]
  };
}

// Vrai si la copie du téléphone manque ou est illisible : synchro.js la recharge alors depuis le compte
let copieAbimee = false;
function chargerEtat() {
  try {
    const lu = JSON.parse(localStorage.getItem(CLE_STOCKAGE));
    if (!lu || typeof lu !== 'object') { copieAbimee = true; return etatVide(); }
    return Object.assign(etatVide(), lu);
  } catch (erreur) {
    copieAbimee = true;
    return etatVide();
  }
}

let etat = chargerEtat();

// Écrit dans la mémoire du téléphone. Renvoie false si elle est pleine : on prévient une fois.
let memoirePleine = false;
function ecrireLocal(cle, texte) {
  try {
    localStorage.setItem(cle, texte);
    memoirePleine = false;
    return true;
  } catch (erreur) {
    if (!memoirePleine && typeof informer === 'function') {
      memoirePleine = true;
      setTimeout(() => informer('Mémoire pleine', 'Ton téléphone n’a plus de place pour l’appli : tes derniers changements ne sont pas gardés ici. Libère de l’espace, ou connecte-toi à ton compte pour les sauvegarder en ligne.'));
    }
    return false;
  }
}

function sauver() {
  if (typeof noterGeste === 'function') noterGeste(); // l'heure du changement, pour départager deux appareils
  ecrireLocal(CLE_STOCKAGE, JSON.stringify(etat)); // la copie du téléphone, toujours à jour
  planifierSynchro(); // puis l'envoi dans le compte en ligne (si connecté)
  if (typeof planifierNotifications === 'function') planifierNotifications(); // les rappels à jour
}

// ----- Les repas de la journée -----
const REPAS = [
  { id: 'petitdej', nom: 'Petit-déjeuner' },
  { id: 'dejeuner', nom: 'Déjeuner' },
  { id: 'collation', nom: 'Collation' },
  { id: 'diner', nom: 'Dîner' }
];

// ----- Aliments -----
// Toutes les valeurs viennent de la table Ciqual 2025 (fichier js/ciqual.js), pour 100 g :
// kcal, protéines (p), glucides (g), lipides (l). La liste proposée est dans js/aliments.js.

// La table complète (3 438 aliments), indexée par code : c'est la seule source des valeurs.
const CIQUAL_PAR_CODE = new Map(CIQUAL.map((a) => [a[0], a]));

function alimentCiqual(code, nom) {
  const [id, nomCiqual, kcal, p, g, l] = CIQUAL_PAR_CODE.get(code);
  return { id, nom: nom || nomCiqual, nomCiqual, kcal, p, g, l, source: 'ciqual' };
}

// La liste courte proposée dans la recherche (js/aliments.js) : nom court + valeurs Ciqual
// Les unités s'écrivent 'cas 13, cac 4' : la clé de l'unité, puis son poids pour cet aliment
// densite : pour une boisson, les grammes d'1 ml (ses unités sont alors écrites en ml)
function alimentListe([nom, code, unites], densite = null, zero = false) {
  const a = alimentCiqual('c' + code, nom);
  if (densite) a.boisson = densite;
  if (zero) { a.kcal = 0; a.p = 0; a.g = 0; a.l = 0; }
  a.unites = (unites || '').split(',').map((x) => x.trim()).filter(Boolean).map((morceau) => {
    const [cle, poids] = morceau.split(/\s+/);
    const [un, plusieurs, g, affichage] = UNITES[cle];
    return { cle, un, plusieurs, affichage, g: Math.round((poids ? Number(poids) : g) * (densite || 1) * 10) / 10 };
  });
  return a;
}
const BOISSONS = LISTE_BOISSONS.map((b) => ({ nom: b.groupe, liste: b.liste.map((x) => alimentListe(x, b.densite || 1, b.zero)) }));
const ALIMENTS_LISTE = LISTE_ALIMENTS.map((x) => alimentListe(x)).concat(BOISSONS.flatMap((b) => b.liste));

// Les 32 aliments de la première version renvoient vers leur équivalent Ciqual,
// pour que les repas déjà enregistrés s'affichent avec les valeurs officielles.
const ANCIENS_VERS_CIQUAL = {
  a01: 36018, a02: 6250, a03: 26036, a04: 26039, a05: 22000, a06: 28900, a07: 9104, a08: 9100,
  a09: 9811, a10: 9810, a11: 4003, a12: 7110, a13: 7001, a14: 32140, a15: 20587, a16: 20030,
  a17: 20351, a18: 20021, a19: 20276, a20: 25604, a21: 13039, a22: 13005, a23: 19593, a24: 19644,
  a25: 19724, a26: 19041, a27: 12115, a28: 17270, a29: 16400, a30: 15000, a31: 31074, a32: 13004
};

// Ceux que l'on peut chercher : ceux créés par l'utilisateur, puis la liste courte
// Mes aliments, sans ceux que j'ai supprimés (gardés à part s'ils sont dans d'anciens repas)
function mesAliments() { return etat.aliments.filter((a) => !a.supprime); }
function tousLesAliments() {
  return mesAliments().concat(ALIMENTS_LISTE);
}

// Retrouver un aliment par son identifiant (un index rend la recherche instantanée).
// Toute la table Ciqual y est, pour les repas enregistrés avant la liste courte.
const INDEX_ALIMENTS = new Map();
CIQUAL.forEach((a) => INDEX_ALIMENTS.set(a[0], alimentCiqual(a[0])));
ALIMENTS_LISTE.concat(ALIMENTS_RESTAURANT).forEach((a) => INDEX_ALIMENTS.set(a.id, a));
Object.entries(ANCIENS_VERS_CIQUAL).forEach(([id, code]) => INDEX_ALIMENTS.set(id, INDEX_ALIMENTS.get('c' + code)));
function trouverAliment(id) {
  return INDEX_ALIMENTS.get(id) || etat.aliments.find((a) => a.id === id);
}

// Les unités d'un aliment : [{ cle, un, plusieurs, g, gDefaut }]. Vide = on le pèse en grammes.
// Si l'utilisateur a modifié le poids d'une unité, c'est son poids qui compte.
function portionsPour(aliment) {
  return (aliment.unites || []).map((u) => {
    const perso = etat.poidsUnites[`${aliment.id}|${u.cle}`];
    return { ...u, gDefaut: u.g, g: perso || u.g, densite: aliment.boisson || null };
  });
}

// « 1 œuf ≈ 50 g », « 1 pincée ≈ 0,5 g »
function textePoidsUnite(u) {
  return `${u.affichage || `1 ${u.un}`} ≈ ${texteMesure(u.g, u.densite)}`;
}

// ----- Grammes ou millilitres -----
// Tout est enregistré en grammes ; une boisson s'affiche et se tape en ml.
function enMesure(g, densite) { return Math.round((g / (densite || 1)) * 10) / 10; }
function enGrammes(valeur, densite) { return Math.round(valeur * (densite || 1) * 10) / 10; }
// « 50 g », « 20 cl », « 15 ml »
function texteMesure(g, densite) {
  const v = enMesure(g, densite);
  if (!densite) return `${fmt(v, v % 1 ? 1 : 0)} g`;
  return v >= 40 ? `${fmt(v / 10, v % 10 ? 1 : 0)} cl` : `${fmt(v, v % 1 ? 1 : 0)} ml`;
}
// « 180 g » ou « 250 ml », pour une ligne de repas
function texteQuantite(aliment, g) {
  const v = Math.round(enMesure(g, aliment && aliment.boisson));
  return `${fmt(v)} ${aliment && aliment.boisson ? 'ml' : 'g'}`;
}

// « 2 œufs », « 1 banane », « 1,5 tranche »
function texteUnite(nombre, unite) {
  return `${fmt(nombre, nombre % 1 ? 1 : 0)} ${nombre > 1 ? unite.plusieurs : unite.un}`;
}

// « Pâtes », « pates » et « Œuf », « oeuf » doivent se trouver pareil
function sansAccents(texte) {
  return texte.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// Recherche : tous les mots tapés doivent être dans le nom.
// Les noms qui commencent par le premier mot passent devant, puis les plus courts.
function chercherAliments(texte, limite = 60) {
  const mots = sansAccents(texte).split(/[^a-z0-9%]+/).filter(Boolean);
  if (!mots.length) return [];
  const trouves = [];
  for (const a of tousLesAliments()) {
    // Chaque mot tapé doit être le début d'un mot du nom : « riz » ne trouve pas « chorizo ».
    // On cherche aussi dans le nom Ciqual complet : « filet » trouve « Poulet, blanc ».
    const nom = a.nomSimple || (a.nomSimple = ' ' + sansAccents(a.nom).replace(/[^a-z0-9%]+/g, ' '));
    const complet = a.nomComplet || (a.nomComplet = nom + ' ' + sansAccents(a.nomCiqual || '').replace(/[^a-z0-9%]+/g, ' '));
    if (!mots.every((m) => complet.includes(' ' + m))) continue;
    let score = 0;
    if (nom.startsWith(' ' + mots[0])) score -= 100;
    if (!mots.every((m) => nom.includes(' ' + m))) score += 30; // trouvé seulement dans le nom Ciqual
    if (!a.source) score -= 50; // ses propres aliments d'abord
    score += nom.length / 10;
    trouves.push({ a, score });
  }
  return trouves.sort((x, y) => x.score - y.score).slice(0, limite).map((t) => t.a);
}

// ----- Dates : un jour s'écrit '2026-12-17' -----
function cleDuJour(date = new Date()) {
  const a = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const j = String(date.getDate()).padStart(2, '0');
  return `${a}-${m}-${j}`;
}

function dateDepuisCle(cle) {
  const [a, m, j] = cle.split('-').map(Number);
  return new Date(a, m - 1, j);
}

function ajouterJours(cle, nombre) {
  const d = dateDepuisCle(cle);
  d.setDate(d.getDate() + nombre);
  return cleDuJour(d);
}

function ecartEnJours(cleA, cleB) {
  return Math.round((dateDepuisCle(cleB) - dateDepuisCle(cleA)) / 86400000);
}

function dateLongue(cle) {
  const texte = dateDepuisCle(cle).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

function dateCourte(cle) {
  return dateDepuisCle(cle).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// ----- Nombres -----
// Lit un nombre tapé à la française (« 87,5 » ou « 87.5 »). Renvoie null si vide.
function lireNombre(texte) {
  if (texte === null || texte === undefined) return null;
  const propre = String(texte).trim().replace(',', '.');
  if (propre === '') return null;
  const n = Number(propre);
  return Number.isFinite(n) ? n : null;
}

// Écrit un nombre à la française : 1480 → « 1 480 », 87.8 → « 87,8 »
function fmt(nombre, decimales = 0) {
  return Number(nombre).toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales
  });
}

// Évite qu'un nom tapé par l'utilisateur soit lu comme du code HTML
function echapper(texte) {
  return String(texte)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function nouvelId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
