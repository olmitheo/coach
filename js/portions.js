// ============================================================
// portions.js : les unités (1 œuf, 1 tranche…) et leur poids moyen
// ============================================================
// Chaque règle : un motif cherché dans le nom de l'aliment (sans accents),
// des mots qui l'excluent, et les unités proposées avec leur poids en grammes.
// Poids moyens courants, partie mangée (sans coquille, sans peau…) : à ajuster si besoin.

const REGLES_PORTIONS = [
  { motif: /^oeuf\b(?!s)/, sauf: /blanc|jaune|poudre|gelee|lait|jambon/, unites: [['œuf', 'œufs', 50]] },
  { motif: /blanc \(blanc d'oeuf\)/, sauf: /poudre/, unites: [['blanc d’œuf', 'blancs d’œuf', 30]] },
  { motif: /jaune \(jaune d'oeuf\)/, sauf: /poudre/, unites: [['jaune d’œuf', 'jaunes d’œuf', 18]] },
  { motif: /^avocat/, unites: [['avocat', 'avocats', 140], ['demi-avocat', 'demi-avocats', 70]] },
  { motif: /^banane\b/, sauf: /seche|plantain/, unites: [['banane', 'bananes', 120]] },
  { motif: /^pomme\b(?! de terre)/, sauf: /compote|jus|seche|chips/, unites: [['pomme', 'pommes', 150]] },
  { motif: /^poire\b/, sauf: /seche|jus/, unites: [['poire', 'poires', 160]] },
  { motif: /^orange\b/, sauf: /jus/, unites: [['orange', 'oranges', 150]] },
  { motif: /^(clementine|mandarine)/, sauf: /jus/, unites: [['clémentine', 'clémentines', 60]] },
  { motif: /^kiwi/, unites: [['kiwi', 'kiwis', 75]] },
  { motif: /^peche\b/, sauf: /sirop/, unites: [['pêche', 'pêches', 150]] },
  { motif: /^abricot\b/, sauf: /sec|sirop/, unites: [['abricot', 'abricots', 40]] },
  { motif: /^fraise\b/, unites: [['fraise', 'fraises', 15]] },
  { motif: /^tomate cerise/, unites: [['tomate cerise', 'tomates cerises', 15]] },
  { motif: /^tomate\b/, sauf: /cerise|sechee|concentre|coulis|sauce|jus/, unites: [['tomate', 'tomates', 120]] },
  { motif: /^carotte\b/, sauf: /jus/, unites: [['carotte', 'carottes', 100]] },
  { motif: /^courgette/, unites: [['courgette', 'courgettes', 250]] },
  { motif: /^concombre/, unites: [['concombre', 'concombres', 300]] },
  { motif: /^pomme de terre\b/, sauf: /chips|puree|frite|noisette|flocon/, unites: [['pomme de terre moyenne', 'pommes de terre moyennes', 150]] },
  { motif: /^pain de mie/, unites: [['tranche', 'tranches', 25]] },
  { motif: /^pain\b|baguette/, sauf: /mie|epice|brioche|chocolat|raisin|lait|grille/, unites: [['tranche', 'tranches', 30], ['quart de baguette', 'quarts de baguette', 62], ['baguette', 'baguettes', 250]] },
  { motif: /^biscotte/, unites: [['biscotte', 'biscottes', 8]] },
  { motif: /^croissant/, unites: [['croissant', 'croissants', 45]] },
  { motif: /^pain au chocolat|chocolatine/, unites: [['pain au chocolat', 'pains au chocolat', 65]] },
  { motif: /^yaourt|^lait fermente/, sauf: /a boire/, unites: [['pot', 'pots', 125]] },
  { motif: /^skyr/, unites: [['pot', 'pots', 150]] },
  { motif: /^fromage blanc/, unites: [['pot', 'pots', 100], ['cuillère à soupe', 'cuillères à soupe', 30]] },
  { motif: /^petit-suisse|^petit suisse/, unites: [['petit-suisse', 'petits-suisses', 60]] },
  { motif: /^lait\b/, sauf: /poudre|concentre|fermente|chocolat|coco/, unites: [['verre', 'verres', 200], ['bol', 'bols', 250]] },
  { motif: /^jus\b|^nectar/, unites: [['verre', 'verres', 200]] },
  { motif: /^(emmental|comte|gruyere|cantal|beaufort|mimolette|gouda|edam|raclette|reblochon|camembert|brie|chevre|roquefort|fromage)\b/, sauf: /blanc|frais|rape/, unites: [['portion', 'portions', 30]] },
  { motif: /^beurre\b/, unites: [['noisette', 'noisettes', 10], ['cuillère à café', 'cuillères à café', 5]] },
  { motif: /^huile\b/, unites: [['cuillère à soupe', 'cuillères à soupe', 13], ['cuillère à café', 'cuillères à café', 4]] },
  { motif: /^sucre\b/, sauf: /canne.*sirop/, unites: [['morceau', 'morceaux', 5], ['cuillère à café', 'cuillères à café', 5]] },
  { motif: /^(miel|confiture|pate a tartiner)/, unites: [['cuillère à café', 'cuillères à café', 7], ['cuillère à soupe', 'cuillères à soupe', 20]] },
  { motif: /flocons d'avoine|^muesli|cereales pour petit dejeuner/, unites: [['bol', 'bols', 40], ['cuillère à soupe', 'cuillères à soupe', 10]] },
  { motif: /^riz\b.*\bcrue?\b/, unites: [['portion', 'portions', 60]] },
  { motif: /^riz\b.*\bcuite?\b/, unites: [['portion', 'portions', 180]] },
  { motif: /^pates\b.*\bcrues?\b/, unites: [['portion', 'portions', 80]] },
  { motif: /^pates\b.*\bcuites?\b/, unites: [['portion', 'portions', 200]] },
  { motif: /steak hache/, unites: [['steak haché', 'steaks hachés', 100]] },
  { motif: /^poulet, filet/, unites: [['filet', 'filets', 120]] },
  { motif: /^jambon\b/, sauf: /persille|des|rape/, unites: [['tranche', 'tranches', 40]] },
  { motif: /^saumon\b/, sauf: /fume|rillette/, unites: [['pavé', 'pavés', 125]] },
  { motif: /^saumon fume/, unites: [['tranche', 'tranches', 25]] },
  { motif: /^(amande|noix|noisette|cacahuete|pistache|noix de cajou)\b/, sauf: /lait|huile|beurre|coco/, unites: [['poignée', 'poignées', 30]] },
  { motif: /^chocolat\b/, sauf: /boisson|poudre|lait chaud/, unites: [['carré', 'carrés', 5]] }
];

// Toujours proposées, en plus des unités propres à l'aliment
const PORTIONS_COMMUNES = [['cuillère à soupe', 'cuillères à soupe', 15], ['cuillère à café', 'cuillères à café', 5]];

// Les unités d'un aliment : [{ un, plusieurs, g }]
function portionsPour(aliment) {
  if (aliment.portions) return aliment.portions; // plats de restaurant (étape suivante)
  const nom = aliment.nomSimple || (aliment.nomSimple = sansAccents(aliment.nom));
  const unites = [];
  for (const regle of REGLES_PORTIONS) {
    if (regle.motif.test(nom) && !(regle.sauf && regle.sauf.test(nom))) {
      regle.unites.forEach((u) => unites.push(u));
      break;
    }
  }
  PORTIONS_COMMUNES.forEach((u) => {
    if (!unites.some((x) => x[0] === u[0])) unites.push(u);
  });
  return unites.map(([un, plusieurs, g]) => ({ un, plusieurs, g }));
}

// « 2 œufs », « 1 tranche », « 1,5 portion »
function texteUnite(nombre, unite) {
  return `${fmt(nombre, nombre % 1 ? 1 : 0)} ${nombre > 1 ? unite.plusieurs : unite.un}`;
}
