// ============================================================
// menus.js : les menus de la semaine, la liste de courses et « avec ce que j'ai »
// ============================================================
// Tout se fait avec des règles, sans IA. Les recettes sont dans recettes.js.
// etat.menus (gardé dans le compte, avec le profil) :
//   mode      : 'routine', 'mixte', 'variete' ou 'sans' (pas de menus)
//   semaines  : { lundi: { date: { cible, repas: { diner: { r: recette, k: kcal visées, lignes: [{ a, g }] } } } } }
//   avis      : { recette: 1 (👍) ou -1 (👎) }     mange : { recette: dernière date }
//   ajust     : { aliment: { f, date } }  (quantités corrigées au bilan)
//   placard   : [aliments à la maison]    courses : { lundi: { aliment: grammes cochés } }
// Le menu reste à part du journal : une ligne n'entre dans le journal que quand on tape ce qu'on a mangé.

const MODES_MENUS = {
  routine: { nom: 'Routine', texte: 'Peu de plats différents, qui reviennent souvent.' },
  mixte: { nom: 'Mixte', texte: 'Petit-déjeuner et midi assez fixes, dîner qui change.' },
  variete: { nom: 'Variété', texte: 'Un maximum de plats différents.' },
  sans: { nom: 'Pas de menus', texte: 'L’appli ne propose pas de repas.' }
};
// Combien de plats différents par semaine, et combien de nouveautés parmi eux (environ un repas sur trois au total)
const PLATS_DIFFERENTS = {
  routine: { petitdej: 2, dejeuner: 2, collation: 2, diner: 3 },
  mixte: { petitdej: 2, dejeuner: 3, collation: 2, diner: 7 },
  variete: { petitdej: 4, dejeuner: 6, collation: 4, diner: 7 }
};
const NOUVEAUTES = {
  routine: { petitdej: 1, dejeuner: 1, collation: 0, diner: 1 },
  mixte: { petitdej: 1, dejeuner: 1, collation: 0, diner: 4 },
  variete: { petitdej: 1, dejeuner: 2, collation: 1, diner: 3 }
};
const PART_REPAS = { petitdej: 0.25, dejeuner: 0.33, collation: 0.1, diner: 0.32 }; // des kcal du jour
const FIN_REPAS = { petitdej: 11, dejeuner: 15, collation: 18, diner: 23 }; // le premier jour, on ne prévoit pas un repas déjà passé
const VITE_FAIT = { petitdej: 5, dejeuner: 20, collation: 5, diner: 20 }; // minutes
const OEUF = 'c22000';
const PETITS_INGREDIENTS = ['c17270', 'c17130', 'c16400', 'c31008', 'c11104', 'c13009']; // huiles, beurre, miel, sauce soja, citron

function menus() {
  const vide = { mode: 'mixte', semaines: {}, avis: {}, mange: {}, ajust: {}, placard: [], courses: {} };
  if (!etat.menus) etat.menus = vide;
  else Object.keys(vide).forEach((c) => { if (etat.menus[c] === undefined) etat.menus[c] = vide[c]; });
  return etat.menus;
}
function menusActifs() { return !!etat.profil && menus().mode !== 'sans'; }

// ============================================================
// Aliments refusés et allergies
// ============================================================
// Une famille d'aliments : les mots que tu peux écrire, et les mots cherchés dans les ingrédients
const FAMILLES_ALIMENTS = [
  [['gluten', 'ble', 'coeliaque'], ['pain', 'pate crue', 'semoule', 'boulgour', 'tortilla', 'avoine', 'muesli', 'biscotte', 'bechamel', 'farine', 'soja sauce', 'chapelure']],
  [['lactose', 'lait', 'laitier', 'laitage'], ['lait', 'laitiere', 'yaourt', 'fromage', 'petit suisse', 'creme', 'beurre', 'emmental', 'parmesan', 'mozzarella', 'feta', 'comte', 'camembert', 'bechamel']],
  [['coco'], ['coco']],
  [['celeri'], ['celeri', 'sauce tomate']],
  [['moutarde'], ['moutarde', 'mayonnaise', 'vinaigrette']],
  [['lupin'], ['lupin']],
  [['mollusque', 'coquillage', 'moule', 'huitre', 'calamar', 'poulpe'], ['mollusque', 'coquillage', 'moule', 'huitre', 'calamar', 'poulpe', 'noix saint jacques']],
  [['fromage'], ['fromage', 'emmental', 'parmesan', 'mozzarella', 'feta', 'comte', 'camembert']],
  [['arachide', 'cacahuete'], ['arachide', 'cacahuete', 'muesli']],
  [['noix', 'coque', 'amande', 'noisette', 'cajou', 'pistache'], ['amande', 'noix', 'noisette', 'cajou', 'pistache', 'muesli']],
  [['sesame'], ['houmous', 'muesli', 'pain']],
  [['oeuf'], ['oeuf', 'mayonnaise']],
  [['soja'], ['soja', 'tofu']],
  [['poisson'], ['saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'surimi']],
  [['crustace', 'mer', 'crevette', 'crabe', 'homard', 'langoustine'], ['crevette', 'surimi', 'crabe', 'homard', 'langoustine']],
  [['porc', 'charcuterie'], ['porc', 'jambon', 'lardon', 'saucisse', 'saucisson', 'chorizo']],
  [['volaille'], ['poulet', 'dinde']],
  [['viande', 'vegetarien', 'vegetarienne'], ['poulet', 'dinde', 'boeuf', 'porc', 'veau', 'agneau', 'jambon', 'lardon', 'saucisse', 'saucisson', 'chorizo']],
  [['vegetarien', 'vegetarienne'], ['saumon', 'thon', 'cabillaud', 'colin', 'sardine', 'maquereau', 'truite', 'surimi', 'crevette']],
  [['vegan', 'vegetalien'], ['poulet', 'dinde', 'boeuf', 'porc', 'jambon', 'saumon', 'thon', 'cabillaud', 'crevette', 'oeuf', 'lait', 'laitiere', 'yaourt', 'fromage', 'petit suisse', 'creme', 'beurre', 'emmental', 'parmesan', 'mozzarella', 'feta', 'miel', 'bechamel']],
  [['legumineuse', 'legume sec'], ['lentille', 'pois chiche', 'haricot rouge', 'houmous', 'soja', 'tofu']]
// Les mêmes règles que pour ce que tu écris (accents, pluriels) : « noix » et « pois » perdent aussi leur dernière lettre
].map(([ecrits, cherches]) => [ecrits.map((m) => motsDuNom(m).join(' ')), cherches.map((m) => motsDuNom(m).join(' '))]);
const MOTS_IGNORES = ['pas', 'de', 'du', 'des', 'le', 'la', 'les', 'un', 'une', 'je', 'aime', 'mange', 'allergie', 'allergique', 'intolerance', 'intolerant', 'intolerante', 'aux', 'au', 'fruit', 'tout', 'tous', 'toute', 'sauf', 'produit', 'et', 'ni', 'sans', 'en', 'ma', 'mon', 'mes', 'refuse', 'deteste'];
const RIEN = ['aucun', 'aucune', 'rien', 'non', 'neant'];

// Les mots d'un texte, sans accents ni pluriel : « Œufs crus » → ['oeuf', 'cru']
function motsDuNom(texte) {
  return sansAccents(String(texte)).split(/[^a-z0-9]+/).filter((m) => m.length > 1).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
}
let cacheExclusions = { cle: null, valeur: null };
// { ids: aliments à éviter dans les recettes, inconnus: mots que l'appli n'a pas compris }
function exclusionsMenus() {
  const n = etat.profil.coachNotes || {};
  const cle = `${n.refus || ''}|${n.allergies || ''}`;
  if (cacheExclusions.cle === cle) return cacheExclusions.valeur;
  const ingredients = [...new Set(RECETTES.flatMap((r) => r.ingredients.map((i) => i[0])))];
  const noms = new Map(ingredients.map((id) => { const a = trouverAliment(id); return [id, motsDuNom(`${a.nom} ${a.nomCiqual}`)]; }));
  const ids = new Set();
  const inconnus = [];
  const allergiesInconnues = [];
  const decouper = (texte, allergie) => String(texte || '').split(/[,;.\n/]| et | ou /i).map((morceau) => ({ morceau, allergie }));
  decouper(n.refus, false).concat(decouper(n.allergies, true)).forEach(({ morceau, allergie }) => {
    const mots = motsDuNom(morceau).filter((m) => !MOTS_IGNORES.includes(m));
    if (!morceau.trim() || (mots.length && mots.every((m) => RIEN.includes(m)))) return;
    if (!mots.length) { inconnus.push(morceau.trim()); if (allergie) allergiesInconnues.push(morceau.trim()); return; } // « fruits » : trop vague
    let compris = false;
    // « fromage blanc », « lait de coco » : un aliment précis, pas toute la famille (sauf allergie : on retire large)
    const precis = !allergie && mots.length > 1 && ingredients.some((id) => { const l = motsDuNom(trouverAliment(id).nom); return mots.every((m) => l.includes(m)); });
    FAMILLES_ALIMENTS.forEach(([ecrits, cherches]) => {
      if (precis || !ecrits.some((e) => e.split(' ').every((x) => mots.includes(x)))) return;
      compris = true;
      noms.forEach((liste, id) => {
        if (ecrits.includes('porc') && liste.includes('poulet')) return; // « jambon de poulet »
        if (ecrits.includes('lait') && (liste.includes('coco') || liste.includes('cacahuete'))) return; // pas du lait
        if (cherches.some((c) => c.split(' ').every((x) => liste.includes(x)))) ids.add(id);
      });
    });
    noms.forEach((liste, id) => {
      if (liste.includes('terre') && !mots.includes('terre')) return; // « pomme » n'est pas « pomme de terre »
      if (mots.every((m) => liste.includes(m))) { ids.add(id); compris = true; }
    });
    if (!compris) compris = tousLesAliments().some((a) => { const l = motsDuNom(`${a.nom} ${a.nomCiqual || ''}`); return mots.every((m) => l.includes(m)); });
    if (!compris) { inconnus.push(morceau.trim()); if (allergie) allergiesInconnues.push(morceau.trim()); }
  });
  cacheExclusions = { cle, valeur: { ids, inconnus, allergiesInconnues } };
  return cacheExclusions.valeur;
}
// À montrer partout où l'on choisit un plat : cette allergie n'est pas prise en compte
function htmlAlerteAllergies() {
  const { allergiesInconnues: a } = exclusionsMenus();
  if (!a.length) return '';
  return `<p class="alerte">Allergie${a.length > 1 ? 's' : ''} non reconnue${a.length > 1 ? 's' : ''} : ${echapper(a.join(', '))}. Les menus n’en tiennent pas compte : vérifie chaque ingrédient avant de manger. <a href="#profil" data-vers-allergies>Modifier</a></p>`;
}
function recettePermise(r) {
  const { ids } = exclusionsMenus();
  return !!r && !r.ingredients.some(([a]) => ids.has(a));
}

// ============================================================
// Les quantités
// ============================================================
function kcalLignes(lignes) { return lignes.reduce((t, l) => t + trouverAliment(l.a).kcal * l.g / 100, 0); }
function arrondirGrammes(g) { return g < 20 ? Math.max(1, Math.round(g)) : g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10; }
function poidsOeuf() { return portionsPour(trouverAliment(OEUF))[0].g; }

// Une recette, avec des quantités ajustées pour arriver aux kcal voulues
function quantitesRecette(r, kcal, sans = []) {
  const { ajust } = menus();
  const parts = r.ingredients.filter(([a]) => !sans.includes(a)).map(([a, g]) => ({ a, g: g * ((ajust[a] && ajust[a].f) || 1) }));
  if (!parts.length) return [];
  // Repas trop pauvre en protéines pour l'objectif du jour : un peu plus de viande, poisson, skyr… (65 % au plus)
  const plan = planDuJour();
  const maigres = parts.filter((l) => l.a !== OEUF && !ajust[l.a] && trouverAliment(l.a).p * 4 > trouverAliment(l.a).kcal * 0.5 && !PETITS_INGREDIENTS.includes(l.a));
  const proteines = () => parts.reduce((t, l) => t + trouverAliment(l.a).p * l.g / 100, 0) / kcalLignes(parts);
  for (let i = 0; i < 5 && maigres.length && proteines() < plan.proteines / plan.cible; i += 1) maigres.forEach((l) => { l.g *= 1.105; });
  const f = Math.max(0.55, Math.min(2.2, kcal / kcalLignes(parts)));
  const lignes = parts.map((l) => {
    const oeuf = l.a === OEUF ? poidsOeuf() : 0; // des œufs entiers
    return { a: l.a, g: oeuf ? Math.max(1, Math.round((l.g * f) / oeuf)) * oeuf : arrondirGrammes(l.g * f) };
  });
  // Les arrondis décalent un peu le total : l'ingrédient principal rattrape la différence
  const kcalDe = (l) => trouverAliment(l.a).kcal * l.g;
  const principal = lignes.filter((l) => l.a !== OEUF && !ajust[l.a]).sort((x, y) => kcalDe(y) - kcalDe(x))[0];
  if (principal && f > 0.55 && f < 2.2) {
    const manque = ((kcal - kcalLignes(lignes)) / trouverAliment(principal.a).kcal) * 100;
    const voulu = Math.max(principal.g * 0.7, Math.min(principal.g * 1.4, principal.g + manque));
    principal.g = voulu < 20 ? Math.max(1, Math.round(voulu)) : Math.round(voulu / 5) * 5;
  }
  return lignes;
}

function repasPrevu(cle, repasId) {
  if (!menusActifs()) return null;
  const j = (menus().semaines[lundiDe(cle)] || {})[cle];
  const m = j && j.repas[repasId];
  return m && RECETTE_PAR_ID.has(m.r) ? m : null;
}
function idLignePrevue(cle, repasId, a) { return `m-${cle}-${repasId}-${a}`; }
function repasEntame(cle, repasId) {
  return (((etat.journal[cle] || {})[repasId]) || []).some((l) => l.id.startsWith(`m-${cle}-${repasId}-`));
}

// Répartit l'objectif du jour entre les repas prévus. Le dîner complète pour tomber juste.
// Un repas sans plat garde sa part de kcal : les autres ne grossissent pas à sa place.
function ajusterJour(cle, j) {
  j.cible = planDuJour().cible;
  let parts = 0;
  let somme = 0;
  REPAS.forEach((r) => {
    const m = j.repas[r.id];
    if (!m || !RECETTE_PAR_ID.has(m.r)) return;
    parts += PART_REPAS[r.id];
    if (!repasEntame(cle, r.id) && !m.fixe) {
      const part = j.cible * PART_REPAS[r.id];
      const reste = j.cible * parts - somme;
      m.k = Math.round(r.id === 'diner' ? Math.max(part * 0.7, Math.min(part * 1.3, reste)) : part);
      m.lignes = quantitesRecette(RECETTE_PAR_ID.get(m.r), m.k, m.sans);
    }
    somme += kcalLignes(m.lignes);
  });
}

// ============================================================
// Choisir les plats
// ============================================================
function recetteConnue(r) { return !!menus().mange[r.id] || menus().avis[r.id] === 1; }
// Un repas de midi peut servir le soir, et inversement
function memeTypeDeRepas(r, repasId) {
  const plat = ['dejeuner', 'diner'];
  return r.repas === repasId || (plat.includes(r.repas) && plat.includes(repasId));
}
function recettesDuJour(cle) {
  const j = (menus().semaines[lundiDe(cle)] || {})[cle];
  return j ? Object.values(j.repas).map((m) => m.r) : [];
}
function recettesVoisines(cle) { return [-1, 0, 1].flatMap((i) => recettesDuJour(ajouterJours(cle, i))); }

function noteRecette(r, { semaineAvant = [], fixe = false } = {}) {
  const plan = planDuJour();
  const n = r.ingredients.reduce((t, [a, g]) => { const x = nutriments(trouverAliment(a), g); return { kcal: t.kcal + x.kcal, p: t.p + x.p }; }, { kcal: 0, p: 0 });
  const proteines = (n.p * 400) / n.kcal - (plan.proteines * 400) / plan.cible; // en % des kcal, par rapport à l'objectif
  let note = Math.random() * 2 + (menus().avis[r.id] || 0) * 3 + Math.max(-1.5, Math.min(1.5, proteines / 8));
  if (semaineAvant.includes(r.id)) note += fixe ? 3 : -2; // les repas fixes reviennent, les autres changent
  return note;
}

// Les plats de la semaine pour un repas : connus d'abord, puis quelques nouveautés
function choisirPlats(repasId, pris, semaineAvant) {
  const m = menus();
  const nombre = PLATS_DIFFERENTS[m.mode][repasId];
  const fixe = m.mode === 'routine' || (m.mode === 'mixte' && repasId !== 'diner');
  const permises = RECETTES.filter((r) => recettePermise(r) && !pris.has(r.id));
  let liste = permises.filter((r) => r.repas === repasId && m.avis[r.id] !== -1);
  if (liste.length < nombre) liste = liste.concat(permises.filter((r) => r.repas !== repasId && memeTypeDeRepas(r, repasId) && m.avis[r.id] !== -1).slice(0, nombre - liste.length));
  if (!liste.length) liste = permises.filter((r) => r.repas === repasId); // tout a un 👎 : mieux que rien
  const notes = new Map(liste.map((r) => [r.id, noteRecette(r, { semaineAvant, fixe })]));
  liste.sort((a, b) => notes.get(b.id) - notes.get(a.id));
  const connus = liste.filter(recetteConnue);
  const nouveaux = liste.filter((r) => !recetteConnue(r));
  const nbNouveaux = Math.min(nouveaux.length, Math.max(NOUVEAUTES[m.mode][repasId], nombre - connus.length));
  const choix = connus.slice(0, nombre - nbNouveaux).concat(nouveaux.slice(0, nbNouveaux));
  choix.forEach((r) => pris.add(r.id));
  return choix;
}

// Prévoit les jours de la semaine à partir de « debut »
function genererSemaine(lundi, debut) {
  const m = menus();
  const semaine = m.semaines[lundi] || (m.semaines[lundi] = {});
  const avant = m.semaines[ajouterJours(lundi, -7)] || {};
  const semaineAvant = [...new Set(Object.values(avant).flatMap((j) => Object.values(j.repas).map((x) => x.r)))];
  const auj = cleDuJour();
  const heure = new Date().getHours();
  const pris = new Set();
  const plats = Object.fromEntries(REPAS.map((r) => [r.id, choisirPlats(r.id, pris, semaineAvant)]));
  const suivant = {};
  for (let d = debut; d <= ajouterJours(lundi, 6); d = ajouterJours(d, 1)) {
    const j = { cible: 0, repas: {} };
    REPAS.forEach((r) => {
      const passe = d === auj && (heure >= FIN_REPAS[r.id] || ((etat.journal[d] || {})[r.id] || []).length);
      if (passe) return; // déjà mangé
      const liste = plats[r.id];
      const hier = recettesDuJour(ajouterJours(d, -1));
      const demain = recettesDuJour(ajouterJours(d, 1));
      for (let i = 0; i < liste.length; i += 1) {
        const rang = ((suivant[r.id] || 0) + i) % liste.length;
        const plat = liste[rang];
        if (hier.includes(plat.id) || demain.includes(plat.id) || (plat.veille && d === auj)) continue;
        j.repas[r.id] = { r: plat.id };
        suivant[r.id] = rang + 1;
        break;
      }
    });
    semaine[d] = j;
    ajusterJour(d, j);
  }
}

// Des plats pour remplacer celui-ci : pas la veille, ni le jour même, ni le lendemain
function platsDeRechange(cle, repasId, genre) {
  const voisines = recettesVoisines(cle);
  const limite = VITE_FAIT[repasId];
  return RECETTES.filter((r) => memeTypeDeRepas(r, repasId) && recettePermise(r) && menus().avis[r.id] !== -1
    && !voisines.includes(r.id) && !(r.veille && cle <= cleDuJour())
    && (!genre || (genre === 'vite' ? r.min <= limite : r.min > limite)))
    .map((r) => ({ r, note: noteRecette(r) + (r.repas === repasId ? 1 : 0) }))
    .sort((a, b) => b.note - a.note).map((x) => x.r);
}

// À appeler avant d'afficher un menu : crée la semaine si besoin, et suit l'objectif, les refus et les allergies.
// Renvoie true si quelque chose a changé.
function majMenus() {
  if (!menusActifs()) return false;
  const m = menus();
  const auj = cleDuJour();
  const lundi = lundiDe(auj);
  let change = false;
  if (!m.semaines[lundi]) { genererSemaine(lundi, auj); change = true; }
  const prochain = ajouterJours(lundi, 7);
  if (jourSemaine(auj) === 6 && !m.semaines[prochain]) { genererSemaine(prochain, prochain); change = true; } // le dimanche : la semaine d'après
  const cible = planDuJour().cible;
  Object.values(m.semaines).forEach((semaine) => Object.entries(semaine).forEach(([d, j]) => {
    if (d < auj) return;
    let refaire = Math.abs(j.cible - cible) >= 30;
    Object.entries(j.repas).forEach(([repasId, x]) => {
      if (repasEntame(d, repasId) || recettePermise(RECETTE_PAR_ID.get(x.r))) return;
      const autre = platsDeRechange(d, repasId)[0];
      if (autre) j.repas[repasId] = { r: autre.id }; else delete j.repas[repasId];
      refaire = true;
    });
    if (refaire) { ajusterJour(d, j); change = true; }
  }));
  // On ne garde que la semaine d'avant, celle-ci et la suivante
  const garder = ajouterJours(lundi, -7);
  [m.semaines, m.courses].forEach((o) => Object.keys(o).forEach((l) => { if (l < garder) { delete o[l]; change = true; } }));
  return change;
}

// Recalcule les quantités des repas à venir (après une correction au bilan)
function recalculerMenus() {
  Object.values(menus().semaines).forEach((s) => Object.entries(s).forEach(([d, j]) => { if (d >= cleDuJour()) ajusterJour(d, j); }));
}
// Nouveau réglage : on refait les menus à partir de demain
function changerModeMenus(mode) {
  const m = menus();
  const avant = m.mode;
  m.mode = mode;
  if (mode !== 'sans' && avant !== mode) {
    const auj = cleDuJour();
    const lundi = lundiDe(auj);
    delete m.semaines[ajouterJours(lundi, 7)];
    if (m.semaines[lundi]) {
      const demain = ajouterJours(auj, 1);
      Object.keys(m.semaines[lundi]).forEach((d) => { if (d >= demain) delete m.semaines[lundi][d]; });
      genererSemaine(lundi, demain);
    }
    majMenus();
  }
  sauver();
}

// ============================================================
// Sur l'écran Repas
// ============================================================
// Les lignes d'un repas : celles du menu (mangées ou non), puis les ajouts hors menu
function lignesDuRepas(cle, repasId) {
  const journal = journalDuJour(cle)[repasId];
  const m = repasPrevu(cle, repasId);
  if (!m) return journal;
  const prevues = m.lignes.map((l) => {
    const id = idLignePrevue(cle, repasId, l.a);
    return journal.find((x) => x.id === id) || { id, alimentId: l.a, mange: null, prevu: l.g };
  });
  return prevues.concat(journal.filter((x) => !prevues.includes(x)));
}

// Première quantité tapée pour un aliment du menu : la ligne entre dans le journal
function noterLignePrevue(cle, repasId, a, mange) {
  const m = repasPrevu(cle, repasId);
  const prevue = m && m.lignes.find((l) => l.a === a);
  if (!prevue) return null;
  const ligne = { id: idLignePrevue(cle, repasId, a), alimentId: a, mange, prevu: prevue.g };
  jourEnregistre(cle)[repasId].push(ligne);
  menus().mange[m.r] = cle;
  return ligne;
}

function htmlPlatPrevu(cle, repasId) {
  const m = repasPrevu(cle, repasId);
  if (!m) return '';
  const r = RECETTE_PAR_ID.get(m.r);
  return `
    <div class="plat-prevu">
      <button class="plat-nom" type="button" data-action="recette"><b>${r.nom}</b><span class="discret">${fmt(Math.round(kcalLignes(m.lignes)))} kcal prévues · ${r.min} min · <u>recette</u></span></button>
      <button class="lien-discret" type="button" data-action="changer-plat" data-si-pas-entame>Changer</button>
    </div>`;
}
function htmlAvisPlat(cle, repasId) {
  const m = repasPrevu(cle, repasId);
  if (!m) return '';
  const avis = menus().avis[m.r] || 0;
  return `
    <button class="bouton secondaire" type="button" data-action="comme-prevu">Mangé comme prévu</button>
    <div class="avis-plat" data-si-entame hidden>
      <span class="discret">Ce plat t’a plu ?</span>
      <button type="button" data-action="avis" data-avis="1" aria-pressed="${avis === 1}" aria-label="J’ai aimé">👍</button>
      <button type="button" data-action="avis" data-avis="-1" aria-pressed="${avis === -1}" aria-label="Je n’ai pas aimé">👎</button>
    </div>`;
}
// En haut de Repas : les trois accès, et ce qu'il faut préparer ce soir
function htmlAccesMenus(cle) {
  if (!etat.profil) return '';
  const demain = repasPrevu(ajouterJours(cle, 1), 'petitdej');
  const veille = cle === cleDuJour() && demain && RECETTE_PAR_ID.get(demain.r).veille;
  return `
    <nav class="acces-menus" aria-label="Menus">
      ${menusActifs() ? '<button type="button" data-action="semaine-menus">Ma semaine</button><button type="button" data-action="courses">Courses</button>' : ''}
      <button type="button" data-action="placard">Avec ce que j’ai</button>
    </nav>
    ${htmlAlerteAllergies()}
    ${veille ? `<p class="discret">À préparer ce soir pour demain matin : ${RECETTE_PAR_ID.get(demain.r).nom}.</p>` : ''}`;
}

// Les boutons des menus sur l'écran Repas. Renvoie true si l'action est traitée ici.
function actionMenus(action, repasId, bouton) {
  const cle = jourRepas;
  if (action === 'semaine-menus') ouvrirSemaineMenus();
  else if (action === 'courses') ouvrirCourses();
  else if (action === 'placard') ouvrirPlacard();
  else if (action === 'recette') { const m = repasPrevu(cle, repasId); ouvrirRecette(RECETTE_PAR_ID.get(m.r), m.lignes); }
  else if (action === 'changer-plat') ouvrirChangerPlat(cle, repasId);
  else if (action === 'comme-prevu') {
    const m = repasPrevu(cle, repasId);
    const faits = journalDuJour(cle)[repasId].map((l) => l.id);
    m.lignes.filter((l) => !faits.includes(idLignePrevue(cle, repasId, l.a))).forEach((l) => noterLignePrevue(cle, repasId, l.a, l.g));
    sauver();
    afficher();
  } else if (action === 'avis') {
    const m = repasPrevu(cle, repasId);
    const valeur = Number(bouton.dataset.avis);
    if (menus().avis[m.r] === valeur) delete menus().avis[m.r]; else menus().avis[m.r] = valeur;
    sauver();
    afficher();
  } else return false;
  return true;
}

// ============================================================
// Les panneaux
// ============================================================
function panneauMenus(titre, corps) {
  const form = ouvrirPanneau(titre, corps);
  form.addEventListener('submit', (e) => e.preventDefault()); // la touche Entrée ne recharge pas la page
  form.scrollTop = 0;
  return form;
}
function fermerPanneauMenus() {
  document.getElementById('feuille').close();
  sauver();
  afficher();
}

// « 6 œufs (300 g) », « 1,2 kg », « 180 g »
function texteCourses(a, g) {
  if (a === OEUF) { const n = Math.ceil(g / poidsOeuf() - 0.01); return `${n} œuf${n > 1 ? 's' : ''}`; }
  const boisson = trouverAliment(a).boisson;
  return g >= 1000 ? `${fmt(g / 1000, 2)} ${boisson ? 'L' : 'kg'}` : texteQuantite(trouverAliment(a), g);
}

function htmlIngredients(lignes) {
  return `<div class="liste">${lignes.map((l) => `<div class="ligne"><span>${echapper(trouverAliment(l.a).nom)}</span><span class="valeur">${l.a === OEUF ? `${texteCourses(l.a, l.g)} (${fmt(l.g)} g)` : texteQuantite(trouverAliment(l.a), l.g)}</span></div>`).join('')}</div>`;
}
function texteTotalRecette(r, lignes) {
  const t = totalAliments(lignes.map((l) => ({ alimentId: l.a, mange: l.g })), 'mange');
  return `${r.min} min · ${fmt(Math.round(t.kcal))} kcal · ${fmt(Math.round(t.p))} g de protéines`;
}
function ouvrirRecette(r, lignes, retour, choisir) {
  const form = panneauMenus(r.nom, `
    ${htmlAlerteAllergies()}
    <p class="discret">${texteTotalRecette(r, lignes)}</p>
    <h3 class="rubrique">Ingrédients, pesés crus</h3>
    ${htmlIngredients(lignes)}
    <h3 class="rubrique">Préparation</h3>
    <ol class="etapes-recette">${r.etapes.map((e) => `<li>${e}</li>`).join('')}</ol>
    ${choisir ? '<button class="bouton" type="button" data-choisir>Choisir ce plat</button>' : ''}
    ${retour ? '<button class="bouton secondaire" type="button" data-retour>Retour</button>' : ''}`);
  if (choisir) form.querySelector('[data-choisir]').addEventListener('click', choisir);
  if (retour) form.querySelector('[data-retour]').addEventListener('click', retour);
}

function htmlCartesPlats(plats) {
  return `<div class="resultats">${plats.map((p, i) => `
    <button type="button" data-plat-propose="${i}"><span>${p.r.nom}<span class="discret" style="display: block">${texteTotalRecette(p.r, p.lignes)}${p.note ? `<br>${p.note}` : ''}</span></span></button>`).join('')}</div>`;
}
function brancherCartesPlats(form, plats, retour, choisir) {
  form.querySelectorAll('[data-plat-propose]').forEach((b) => b.addEventListener('click', () => {
    const p = plats[Number(b.dataset.platPropose)];
    ouvrirRecette(p.r, p.lignes, retour, () => choisir(p));
  }));
}

// Changer un plat : « vite fait » ou « envie de cuisiner », avec des kcal proches
function ouvrirChangerPlat(cle, repasId, genre = 'vite') {
  const prevu = repasPrevu(cle, repasId);
  const m = prevu || { k: Math.round(planDuJour().cible * PART_REPAS[repasId]) }; // rien de prévu : une idée de plat
  const sansChoix = repasId === 'collation'; // toutes les collations sont rapides
  const plats = platsDeRechange(cle, repasId, sansChoix ? null : genre)
    .map((r) => ({ r, lignes: quantitesRecette(r, m.k) }))
    .filter((p) => Math.abs(kcalLignes(p.lignes) - m.k) <= Math.max(60, m.k * 0.12)).slice(0, 3);
  const form = panneauMenus(prevu ? 'Changer de plat' : 'Idée de plat', `
    <p class="discret">${prevu ? `Prévu : ${RECETTE_PAR_ID.get(m.r).nom}, ${fmt(Math.round(kcalLignes(m.lignes)))} kcal.` : `Environ ${fmt(m.k)} kcal pour ce repas.`}</p>
    ${sansChoix ? '' : `<div class="pastilles" role="radiogroup" aria-label="Temps de cuisine">
      <label><input type="radio" name="genre" value="vite" ${genre === 'vite' ? 'checked' : ''}>Vite fait</label>
      <label><input type="radio" name="genre" value="cuisiner" ${genre === 'cuisiner' ? 'checked' : ''}>Envie de cuisiner</label>
    </div>`}
    ${plats.length ? htmlCartesPlats(plats) : '<p class="texte">Aucun autre plat ne convient ici sans se répéter d’un jour à l’autre. Essaie l’autre choix.</p>'}
    ${prevu ? '<button class="lien-discret" type="button" data-retirer-plat>Ne rien prévoir pour ce repas</button>' : ''}`);
  form.querySelectorAll('[name="genre"]').forEach((x) => x.addEventListener('change', () => ouvrirChangerPlat(cle, repasId, x.value)));
  brancherCartesPlats(form, plats, () => ouvrirChangerPlat(cle, repasId, genre), (p) => {
    const semaine = menus().semaines[lundiDe(cle)] || (menus().semaines[lundiDe(cle)] = {});
    const j = semaine[cle] || (semaine[cle] = { cible: planDuJour().cible, repas: {} });
    j.repas[repasId] = { r: p.r.id, k: m.k, lignes: p.lignes, ...(m.fixe ? { fixe: true } : {}) };
    fermerPanneauMenus();
  });
  if (prevu) form.querySelector('[data-retirer-plat]').addEventListener('click', () => {
    delete menus().semaines[lundiDe(cle)][cle].repas[repasId];
    fermerPanneauMenus();
  });
}

function ouvrirSemaineMenus() {
  const jours = Object.values(menus().semaines).flatMap((s) => Object.keys(s)).filter((d) => d >= cleDuJour()).sort();
  const form = panneauMenus('Ma semaine', htmlAlerteAllergies() + jours.map((d) => {
    const plats = REPAS.map((r) => [r, repasPrevu(d, r.id)]).filter((x) => x[1]);
    const kcal = plats.reduce((t, [, m]) => t + kcalLignes(m.lignes), 0);
    return `
      <button class="jour-menu" type="button" data-jour="${d}">
        <span class="auj-ligne"><b>${d === cleDuJour() ? 'Aujourd’hui' : dateLongue(d)}</b><span class="discret">${plats.length ? `${fmt(Math.round(kcal))} kcal` : 'rien de prévu'}</span></span>
        ${plats.map(([r, m]) => `<span class="plat-du-jour"><span class="discret">${r.nom}</span><span>${RECETTE_PAR_ID.get(m.r).nom}</span></span>`).join('')}
      </button>`;
  }).join('') || '<p class="texte">Aucun menu prévu.</p>');
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-jour]');
    if (!b) return;
    jourRepas = b.dataset.jour;
    document.getElementById('feuille').close();
    afficher();
    window.scrollTo(0, 0);
  });
}

// ============================================================
// La liste de courses
// ============================================================
// [{ a, g }] : tout ce qu'il faut pour les repas prévus de la semaine
function listeCourses(lundi) {
  const total = {};
  Object.values(menus().semaines[lundi] || {}).forEach((j) => Object.values(j.repas).forEach((m) => m.lignes.forEach((l) => { total[l.a] = (total[l.a] || 0) + l.g; })));
  return Object.entries(total).filter(([, g]) => g > 0).map(([a, g]) => ({ a, g, nom: trouverAliment(a).nom }))
    .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
}
// Déjà pris ? Un petit écart (10 %, ou 10 g) ne remet pas l'article « à prendre »
function articlePris(pris, voulu) { return !!pris && pris >= Math.min(voulu * 0.9, voulu - 10); }
function ouvrirCourses(lundi = lundiDe(cleDuJour())) {
  if (majMenus()) sauver();
  const m = menus();
  const liste = listeCourses(lundi);
  const coches = m.courses[lundi] || (m.courses[lundi] = {});
  if (m.coursesVues !== lundi) { m.coursesVues = lundi; sauver(); }
  const semaines = Object.keys(m.semaines).filter((l) => l >= lundiDe(cleDuJour())).sort();
  const compte = () => {
    const reste = liste.filter((x) => !articlePris(coches[x.a], x.g)).length;
    return reste ? `${reste} article${reste > 1 ? 's' : ''} à prendre` : liste.length ? 'Tout est pris' : 'Rien à acheter';
  };
  const form = panneauMenus('Liste de courses', `
    ${semaines.length > 1 ? `<div class="pastilles">${semaines.map((l, i) => `<label><input type="radio" name="semaine" value="${l}" ${l === lundi ? 'checked' : ''}>${i ? 'Semaine prochaine' : 'Cette semaine'}</label>`).join('')}</div>` : ''}
    <p class="discret">Repas prévus du ${dateCourte(Object.keys(m.semaines[lundi] || {}).sort()[0] || lundi)} au ${dateCourte(ajouterJours(lundi, 6))}, pour une personne. <span data-compte>${compte()}</span>.</p>
    <div class="courses">${liste.map((x) => {
      const pris = coches[x.a] || 0;
      return `<label class="case"><input type="checkbox" value="${x.a}" ${articlePris(pris, x.g) ? 'checked' : ''}><span class="nom">${echapper(x.nom)}${pris && !articlePris(pris, x.g) ? `<span class="discret" style="display: block">déjà pris : ${texteCourses(x.a, pris)}</span>` : ''}</span><span class="valeur">${texteCourses(x.a, x.g)}</span></label>`;
    }).join('')}</div>`);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'semaine') return ouvrirCourses(e.target.value);
    const x = liste.find((l) => l.a === e.target.value);
    if (e.target.checked) coches[x.a] = x.g; else delete coches[x.a];
    form.querySelector('[data-compte]').textContent = compte();
    sauver();
  });
}
// Le lundi, sur Aujourd'hui, tant que la liste n'a pas été ouverte
function htmlCarteCourses() {
  if (!menusActifs() || jourSemaine(cleDuJour()) !== 0) return '';
  if (majMenus()) sauver();
  const lundi = lundiDe(cleDuJour());
  if (menus().coursesVues === lundi || !listeCourses(lundi).length) return '';
  return `
    <section class="carte">
      <div class="auj-ligne"><h2>Liste de courses</h2><span class="discret">${listeCourses(lundi).length} articles</span></div>
      <div>Ta liste de la semaine est prête.</div>
      <button class="bouton secondaire" type="button" data-ouvrir-courses>Voir la liste</button>
    </section>`;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-ouvrir-courses]')) return;
  ouvrirCourses();
  document.getElementById('feuille').addEventListener('close', afficher, { once: true });
});

// ============================================================
// « Avec ce que j'ai »
// ============================================================
// « Riz blanc, cru » et « Riz blanc, cuit » : le même aliment à la maison
function nomSansCuisson(nom) { return nom.replace(/, (cru|crue|crus|crues|cuit|cuite|cuits|cuites)\b.*$/i, ''); }

function alimentsPlacard() {
  const vus = new Map();
  const desRecettes = new Set(RECETTES.flatMap((r) => r.ingredients.map((i) => i[0])));
  tousLesAliments().slice().sort((a, b) => desRecettes.has(b.id) - desRecettes.has(a.id)).forEach((a) => {
    const nom = nomSansCuisson(a.nom);
    if (!vus.has(nom)) vus.set(nom, { id: a.id, nom, recette: desRecettes.has(a.id), mots: sansAccents(`${a.nom} ${a.nomCiqual || ''}`) });
  });
  return [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

function ouvrirPlacard() {
  const m = menus();
  const tous = alimentsPlacard();
  const ligne = (a) => `<label class="case"><input type="checkbox" value="${a.id}" ${m.placard.includes(a.id) ? 'checked' : ''}><span class="nom">${echapper(a.nom)}</span></label>`;
  const form = panneauMenus('Avec ce que j’ai', `
    <p class="discret">Coche ce que tu as dans le frigo et les placards. C’est gardé pour la prochaine fois.</p>
    <input class="saisie" type="search" data-recherche placeholder="Rechercher un aliment" aria-label="Rechercher un aliment" autocomplete="off">
    <div class="courses" data-liste></div>
    <div class="bas-panneau"><button class="bouton" type="button" data-proposer></button></div>`);
  const zone = form.querySelector('[data-liste]');
  const bouton = form.querySelector('[data-proposer]');
  const compter = () => { bouton.textContent = m.placard.length ? `Proposer des plats (${m.placard.length} aliment${m.placard.length > 1 ? 's' : ''})` : 'Proposer des plats'; };
  const montrer = () => {
    const texte = sansAccents(form.querySelector('[data-recherche]').value);
    const coches = tous.filter((a) => m.placard.includes(a.id));
    // Sans recherche : ce qui est coché, puis les aliments utilisés par les recettes
    zone.innerHTML = texte.length >= 2
      ? tous.filter((a) => texte.split(/\s+/).every((x) => a.mots.includes(x))).map(ligne).join('') || '<p class="discret">Aucun aliment trouvé.</p>'
      : `${coches.length ? `<h3 class="rubrique">À la maison</h3>${coches.map(ligne).join('')}` : ''}<h3 class="rubrique">Utilisés dans les recettes</h3>${tous.filter((a) => a.recette && !coches.includes(a)).map(ligne).join('')}`;
  };
  montrer();
  compter();
  form.querySelector('[data-recherche]').addEventListener('input', montrer);
  zone.addEventListener('change', (e) => {
    const id = e.target.value;
    m.placard = e.target.checked ? m.placard.concat(id) : m.placard.filter((x) => x !== id);
    sauver();
    compter();
  });
  bouton.addEventListener('click', () => ouvrirPlatsPlacard());
}

// Les kcal disponibles pour ce repas : ce qui reste du jour, moins les autres repas prévus, pas encore mangés
function kcalPourRepas(repasId) {
  const auj = cleDuJour();
  const { cible } = planDuJour();
  const reste = cible - totalJour(auj, 'mange').kcal;
  const rang = REPAS.findIndex((r) => r.id === repasId);
  const heure = new Date().getHours();
  const autres = REPAS.filter((r, i) => i > rang || (i < rang && heure < FIN_REPAS[r.id]))
    .map((r) => (repasEntame(auj, r.id) ? null : repasPrevu(auj, r.id))).filter(Boolean).reduce((t, m) => t + kcalLignes(m.lignes), 0);
  const normal = cible * PART_REPAS[repasId];
  return { reste, voulu: Math.min(reste, Math.max(normal * 0.6, Math.min(normal * 1.3, reste - autres))) };
}
function platsAvecPlacard(repasId) {
  const auj = cleDuJour();
  const maison = new Set(menus().placard.map(trouverAliment).filter(Boolean).map((a) => nomSansCuisson(a.nom)));
  const ai = (a) => maison.has(nomSansCuisson(trouverAliment(a).nom));
  const { reste, voulu } = kcalPourRepas(repasId);
  if (voulu <= 0) return [];
  const voisines = [-1, 0, 1].flatMap((i) => Object.entries(((menus().semaines[lundiDe(ajouterJours(auj, i))] || {})[ajouterJours(auj, i)] || { repas: {} }).repas)
    .filter(([id]) => i !== 0 || id !== repasId).map(([, m]) => m.r));
  return RECETTES.filter((r) => memeTypeDeRepas(r, repasId) && recettePermise(r) && menus().avis[r.id] !== -1 && !r.veille && !voisines.includes(r.id))
    .map((r) => {
      const importants = r.ingredients.map((i) => i[0]).filter((a) => !PETITS_INGREDIENTS.includes(a));
      const manque = r.ingredients.map((i) => i[0]).filter((a) => !ai(a));
      return { r, part: importants.filter(ai).length / importants.length, manque, lignes: quantitesRecette(r, voulu) };
    })
    .filter((p) => p.part > 0.5 && kcalLignes(p.lignes) <= reste + 10)
    .sort((a, b) => b.part - a.part || a.manque.length - b.manque.length || (menus().avis[b.r.id] || 0) - (menus().avis[a.r.id] || 0))
    .slice(0, 3)
    .map((p) => ({ ...p, note: p.manque.length ? `Il te manque : ${p.manque.map((a) => nomSansCuisson(trouverAliment(a).nom).toLowerCase()).join(', ')}` : 'Tu as tout' }));
}
function ouvrirPlatsPlacard(repasId) {
  const auj = cleDuJour();
  const heure = new Date().getHours();
  const libres = REPAS.filter((r) => !repasEntame(auj, r.id));
  const choisi = repasId || (libres.find((r) => heure < FIN_REPAS[r.id] && !journalDuJour(auj)[r.id].length) || libres[libres.length - 1] || {}).id;
  if (!choisi) return informer('Repas déjà notés', 'Tous tes repas du jour sont déjà notés. Reviens demain.');
  const plats = platsAvecPlacard(choisi);
  const { reste } = kcalPourRepas(choisi);
  const form = panneauMenus('Avec ce que j’ai', `
    <div class="pastilles" role="radiogroup" aria-label="Pour quel repas">${libres.map((r) => `<label><input type="radio" name="repas" value="${r.id}" ${r.id === choisi ? 'checked' : ''}>${r.nom}</label>`).join('')}</div>
    <p class="discret">${reste > 0 ? `Il te reste ${fmt(Math.round(reste))} kcal aujourd’hui.` : 'Tu as atteint ton objectif de kcal du jour.'}</p>
    ${plats.length ? htmlCartesPlats(plats) : `<p class="texte">${!menus().placard.length ? 'Coche d’abord les aliments que tu as.' : reste <= 0 ? 'Aucun plat ne rentre dans tes kcal restantes.' : 'Aucune recette n’utilise surtout ces aliments, dans tes kcal restantes. Coche d’autres aliments ou choisis un autre repas.'}</p>`}
    <button class="bouton secondaire" type="button" data-retour>Modifier mes aliments</button>`);
  form.querySelectorAll('[name="repas"]').forEach((x) => x.addEventListener('change', () => ouvrirPlatsPlacard(x.value)));
  form.querySelector('[data-retour]').addEventListener('click', ouvrirPlacard);
  brancherCartesPlats(form, plats, () => ouvrirPlatsPlacard(choisi), (p) => {
    const m = menus();
    if (m.mode === 'sans') m.mode = 'mixte'; // choisir un plat prévu active les menus
    const semaine = m.semaines[lundiDe(auj)] || (m.semaines[lundiDe(auj)] = {});
    const j = semaine[auj] || (semaine[auj] = { cible: planDuJour().cible, repas: {} });
    j.repas[choisi] = { r: p.r.id, k: Math.round(kcalLignes(p.lignes)), lignes: p.lignes, fixe: true };
    jourRepas = auj;
    fermerPanneauMenus();
  });
}

// ============================================================
// Le bilan du dimanche : les quantités qui diffèrent souvent
// ============================================================
const ECARTS_MINIMUM = 3; // au moins 3 fois en 14 jours, et dans la plupart des cas
function propositionsMenus(fin = cleDuJour()) {
  if (!menusActifs()) return [];
  const { ajust } = menus();
  const rapports = {};
  for (let i = 0; i < 14; i += 1) {
    const d = ajouterJours(fin, -i);
    REPAS.forEach((r) => (((etat.journal[d] || {})[r.id]) || []).forEach((l) => {
      if (!(l.prevu > 0) || l.mange === null || !l.id.startsWith('m-')) return;
      if (ajust[l.alimentId] && d <= ajust[l.alimentId].date) return; // déjà vu à un bilan précédent
      (rapports[l.alimentId] || (rapports[l.alimentId] = [])).push(l.mange / l.prevu);
    }));
  }
  return Object.entries(rapports).map(([a, liste]) => {
    const plus = liste.filter((x) => x >= 1.15).length;
    const moins = liste.filter((x) => x <= 0.85).length;
    const fois = Math.max(plus, moins);
    if (fois < ECARTS_MINIMUM || fois / liste.length < 0.6) return null;
    const milieu = liste.slice().sort((x, y) => x - y)[Math.floor(liste.length / 2)];
    const ancien = (ajust[a] && ajust[a].f) || 1;
    const f = Math.max(0.5, Math.min(1.8, ancien * milieu));
    return Math.abs(f - ancien) < 0.05 ? null : { a, f, ancien, fois, total: liste.length, pourcent: Math.round(Math.abs(milieu - 1) * 100), plus: plus > moins };
  }).filter(Boolean).sort((x, y) => y.fois - x.fois).slice(0, 3);
}
function htmlPropositionsMenus() {
  if (jourSemaine(cleDuJour()) !== 6) return '';
  const liste = propositionsMenus();
  if (!liste.length) return '';
  return `
    <section>
      <h2>Tes menus</h2>
      ${liste.map((x) => `
        <div class="carte" data-ajust-menu="${x.a}">
          <p class="texte">${echapper(nomSansCuisson(trouverAliment(x.a).nom))} : ${x.fois} fois sur ${x.total}, tu en as mangé ${x.plus ? 'plus' : 'moins'} que prévu (environ ${x.pourcent} % ${x.plus ? 'de plus' : 'de moins'}). On ajuste les prochains menus ? Les autres aliments compensent pour garder tes kcal.</p>
          <div class="deux-boutons"><button class="bouton secondaire" type="button" data-menu-non>Non</button><button class="bouton" type="button" data-menu-oui>Ajuster</button></div>
        </div>`).join('')}
    </section>`;
}
function brancherPropositionsMenus() {
  document.querySelectorAll('[data-ajust-menu]').forEach((carte) => carte.addEventListener('click', (e) => {
    const oui = e.target.closest('[data-menu-oui]');
    if (!oui && !e.target.closest('[data-menu-non]')) return;
    const x = propositionsMenus().find((p) => p.a === carte.dataset.ajustMenu);
    if (x) menus().ajust[x.a] = { f: Math.round((oui ? x.f : x.ancien) * 100) / 100, date: cleDuJour() };
    if (oui) recalculerMenus();
    sauver();
    afficher();
  }));
}

// ============================================================
// Le Profil
// ============================================================
function htmlMenusProfil() {
  const m = menus();
  const n = etat.profil.coachNotes || {};
  return `
    <div class="pastilles" role="radiogroup" aria-label="Menus de la semaine">
        ${Object.entries(MODES_MENUS).map(([id, x]) => `<label><input type="radio" name="mode-menus" value="${id}" ${m.mode === id ? 'checked' : ''}>${x.nom}</label>`).join('')}
      </div>
      <p class="discret" id="texte-mode-menus">${MODES_MENUS[m.mode].texte}</p>
      <label class="champ"><span>Mes allergies</span><input class="saisie" data-note-coach="allergies" maxlength="300" value="${echapper(n.allergies || '')}" placeholder="Arachide, lactose…"></label>
      <label class="champ"><span>Aliments que je refuse</span><input class="saisie" data-note-coach="refus" maxlength="300" value="${echapper(n.refus || '')}" placeholder="Champignons, poisson…"></label>
      <p class="discret" id="texte-exclusions" role="status">${texteExclusions()}</p>`;
}
function texteExclusions() {
  const { inconnus } = exclusionsMenus();
  const retirees = RECETTES.filter((r) => !recettePermise(r)).length;
  const n = etat.profil.coachNotes || {};
  return [
    retirees ? `${retirees} recette${retirees > 1 ? 's' : ''} sur ${RECETTES.length} retirée${retirees > 1 ? 's' : ''} de tes menus.` : 'Sépare-les par des virgules. Les recettes concernées sont retirées des menus.',
    inconnus.length ? `Pas reconnu : ${echapper(inconnus.join(', '))}. Écris-le autrement, sinon les menus n’en tiennent pas compte.` : '',
    ...REPAS.filter((r) => retirees && RECETTES.filter((x) => x.repas === r.id && recettePermise(x)).length < 2 && ['petitdej', 'collation'].includes(r.id)).map((r) => `Il reste trop peu de recettes pour le repas « ${r.nom.toLowerCase()} » : certains jours, il sera à choisir toi-même.`),
    n.allergies ? 'En cas d’allergie, vérifie toujours les étiquettes : l’appli ne connaît pas les traces.' : ''
  ].filter(Boolean).join(' ');
}
function brancherMenusProfil() {
  document.querySelectorAll('[name="mode-menus"]').forEach((x) => x.addEventListener('change', () => {
    changerModeMenus(x.value);
    document.getElementById('texte-mode-menus').textContent = `${MODES_MENUS[x.value].texte}${x.value === 'sans' ? '' : ' Les menus changent à partir de demain.'}`;
  }));
}

// « Modifier », dans l'alerte allergie : ouvre directement la bonne ligne du Profil
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-vers-allergies]')) return;
  plisOuverts.add('p-menus');
  const feuille = document.getElementById('feuille');
  if (feuille.open) feuille.close();
});
