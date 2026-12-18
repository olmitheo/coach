// ============================================================
// donnees.js : où l'appli range ses informations, et petits outils
// ============================================================
// Tout est gardé dans le téléphone (localStorage), sous une seule clé.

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
    plats: []          // plats enregistrés : [{ id, nom, lignes: [{ alimentId, mange, portion }] }]
  };
}

function chargerEtat() {
  try {
    const texte = localStorage.getItem(CLE_STOCKAGE);
    return Object.assign(etatVide(), texte ? JSON.parse(texte) : {});
  } catch (erreur) {
    return etatVide();
  }
}

let etat = chargerEtat();

function sauver() {
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat));
}

// ----- Les repas de la journée -----
const REPAS = [
  { id: 'petitdej', nom: 'Petit-déjeuner' },
  { id: 'dejeuner', nom: 'Déjeuner' },
  { id: 'collation', nom: 'Collation' },
  { id: 'diner', nom: 'Dîner' }
];

// ----- Aliments -----
// La liste principale vient de la table Ciqual 2025 (fichier js/ciqual.js).
// Valeurs pour 100 g : kcal, protéines (p), glucides (g), lipides (l).

// Les 32 aliments de la première version : ils ne sont plus proposés dans la recherche,
// mais on les garde pour que les repas déjà enregistrés s'affichent toujours.
const ALIMENTS_ANCIENS = [
  ['a01', 'Blanc de poulet, cuit', 150, 30, 0, 3],
  ['a02', 'Steak haché 5 %, cru', 125, 21, 0, 5],
  ['a03', 'Saumon, cru', 200, 20, 0, 13],
  ['a04', 'Thon au naturel, égoutté', 115, 26, 0, 1],
  ['a05', 'Œuf entier', 140, 12.5, 0.5, 10],
  ['a06', 'Jambon blanc', 115, 20, 1, 3.5],
  ['a07', 'Riz blanc, cuit', 130, 2.7, 28, 0.3],
  ['a08', 'Riz blanc, cru', 350, 7, 78, 0.6],
  ['a09', 'Pâtes, cuites', 150, 5, 30, 0.9],
  ['a10', 'Pâtes, crues', 355, 12.5, 71, 1.5],
  ['a11', 'Pomme de terre, cuite', 80, 2, 17, 0.1],
  ['a12', 'Pain complet', 245, 9, 43, 3],
  ['a13', 'Baguette', 270, 9, 56, 1.3],
  ['a14', "Flocons d'avoine", 370, 13, 60, 7],
  ['a15', 'Lentilles, cuites', 115, 9, 17, 0.5],
  ['a16', 'Haricots verts, cuits', 30, 2, 4, 0.2],
  ['a17', 'Brocoli, cuit', 35, 2.4, 4, 0.4],
  ['a18', 'Courgette, cuite', 20, 1.3, 2.5, 0.3],
  ['a19', 'Tomate', 18, 0.9, 3, 0.2],
  ['a20', 'Salade verte', 15, 1.3, 1.5, 0.2],
  ['a21', 'Pomme', 53, 0.3, 12, 0.2],
  ['a22', 'Banane', 90, 1.1, 20, 0.3],
  ['a23', 'Yaourt nature', 55, 4, 5, 2],
  ['a24', 'Fromage blanc 0 %', 45, 7.5, 3.8, 0.2],
  ['a25', 'Skyr', 60, 10, 4, 0.2],
  ['a26', 'Lait demi-écrémé', 46, 3.3, 4.8, 1.6],
  ['a27', 'Emmental', 380, 28, 0, 30],
  ['a28', "Huile d'olive", 900, 0, 0, 100],
  ['a29', 'Beurre', 745, 0.7, 0.7, 82],
  ['a30', 'Amandes', 600, 21, 8, 52],
  ['a31', 'Chocolat noir 70 %', 570, 8, 33, 42],
  ['a32', 'Avocat', 160, 2, 1.5, 15]
].map(([id, nom, kcal, p, g, l]) => ({ id, nom, kcal, p, g, l }));

const ALIMENTS_CIQUAL = CIQUAL.map(([id, nom, kcal, p, g, l]) => ({ id, nom, kcal, p, g, l, source: 'ciqual' }));

// Ceux que l'on peut chercher : ceux créés par l'utilisateur, les plats de restaurant, puis Ciqual
function tousLesAliments() {
  return etat.aliments.concat(ALIMENTS_RESTAURANT, ALIMENTS_CIQUAL);
}

// Retrouver un aliment par son identifiant (un index rend la recherche instantanée)
const INDEX_ALIMENTS = new Map(ALIMENTS_CIQUAL.concat(ALIMENTS_RESTAURANT, ALIMENTS_ANCIENS).map((a) => [a.id, a]));
function trouverAliment(id) {
  return INDEX_ALIMENTS.get(id) || etat.aliments.find((a) => a.id === id);
}

// « Pâtes », « pates » et « Œuf », « oeuf » doivent se trouver pareil
function sansAccents(texte) {
  return texte.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// Recherche : tous les mots tapés doivent être dans le nom.
// Les noms qui commencent par le premier mot passent devant, puis le « cru », puis les plus courts.
function chercherAliments(texte, limite = 60) {
  const mots = sansAccents(texte).split(/[\s,]+/).filter(Boolean);
  if (!mots.length) return [];
  const trouves = [];
  for (const a of tousLesAliments()) {
    const nom = a.nomSimple || (a.nomSimple = sansAccents(a.nom));
    if (!mots.every((m) => nom.includes(m))) continue;
    let score = 0;
    if (nom.startsWith(mots[0])) score -= 100;
    if (/\bcrue?s?\b/.test(nom)) score -= 20;
    if (!a.source) score -= 50; // ses propres aliments d'abord
    if (a.estimation) score -= 10; // puis les plats de restaurant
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
