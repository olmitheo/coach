// ============================================================
// aliments.js : la liste courte des aliments proposés dans la recherche
// ============================================================
// Chaque ligne : [nom affiché, code Ciqual, unité facultative]
// Les kcal, protéines, glucides et lipides ne sont PAS écrits ici : l'appli les lit
// dans la table Ciqual 2025 (js/ciqual.js) grâce au code.
//
// Unité : [nom au singulier, nom au pluriel, poids moyen d'une unité en grammes].
// Ciqual ne donne pas le poids d'une unité : ces poids moyens (partie mangée) sont des
// estimations, à corriger ici si besoin. Pour ces aliments, l'appli demande un nombre.

const UNITES = {
  oeuf:       ['œuf', 'œufs', 50],
  blancOeuf:  ['blanc d’œuf', 'blancs d’œuf', 30],
  banane:     ['banane', 'bananes', 120],
  pomme:      ['pomme', 'pommes', 150],
  poire:      ['poire', 'poires', 160],
  orange:     ['orange', 'oranges', 150],
  clementine: ['clémentine', 'clémentines', 60],
  kiwi:       ['kiwi', 'kiwis', 75],
  peche:      ['pêche', 'pêches', 150],
  abricot:    ['abricot', 'abricots', 40],
  avocat:     ['avocat', 'avocats', 140],
  citron:     ['citron', 'citrons', 60],
  datte:      ['datte', 'dattes', 8],
  tomate:     ['tomate', 'tomates', 120],
  trancheMie: ['tranche', 'tranches', 25],
  tranchePain:['tranche', 'tranches', 30],
  biscotte:   ['biscotte', 'biscottes', 8],
  tortilla:   ['galette', 'galettes', 40],
  croissant:  ['croissant', 'croissants', 45],
  painChoc:   ['pain au chocolat', 'pains au chocolat', 65],
  galetteRiz: ['galette', 'galettes', 8],
  petitBeurre:['biscuit', 'biscuits', 8],
  yaourt:     ['pot', 'pots', 125],
  yaourtGrec: ['pot', 'pots', 150],
  petitSuisse:['petit-suisse', 'petits-suisses', 60],
  camembert:  ['portion', 'portions', 30],
  trancheJambon: ['tranche', 'tranches', 40],
  trancheBlanc:  ['tranche', 'tranches', 30],
  saumonFume: ['tranche', 'tranches', 25],
  knack:      ['saucisse', 'saucisses', 35],
  steakHache: ['steak haché', 'steaks hachés', 100],
  carreChoc:  ['carré', 'carrés', 5],
  sucre:      ['morceau', 'morceaux', 5],
  cuillereHuile: ['cuillère à soupe', 'cuillères à soupe', 13],
  noisetteBeurre: ['noisette', 'noisettes', 10],
  cuillereCafe7:  ['cuillère à café', 'cuillères à café', 7],
  cuillereSoupe15: ['cuillère à soupe', 'cuillères à soupe', 15]
};

const LISTE_ALIMENTS = [
  // ----- Viandes et volailles -----
  ['Poulet, blanc, cru', 36017], ['Poulet, blanc, cuit', 36018],
  ['Poulet, cuisse, crue', 36024], ['Poulet, cuisse, cuite', 36006],
  ['Dinde, escalope, crue', 36304], ['Dinde, escalope, cuite', 36306],
  ['Bœuf haché 5 %, cru', 6250, 'steakHache'], ['Bœuf haché 5 %, cuit', 6251, 'steakHache'],
  ['Bœuf haché 15 %, cru', 6254, 'steakHache'], ['Bœuf haché 15 %, cuit', 6255, 'steakHache'],
  ['Bœuf, steak, cru', 6201], ['Bœuf, rumsteck, cuit', 6207],
  ['Porc, filet mignon, cru', 28204], ['Porc, filet mignon, cuit', 28203], ['Porc, côte, cuite', 28101],
  ['Veau, escalope, crue', 6521], ['Veau, escalope, cuite', 6520],
  ['Agneau, gigot, cru', 21502],
  ['Jambon blanc', 28900, 'trancheJambon'], ['Jambon cru', 28800, 'trancheBlanc'],
  ['Blanc de poulet en tranches', 28963, 'trancheBlanc'], ['Blanc de dinde en tranches', 28964, 'trancheBlanc'],
  ['Lardons, crus', 28501], ['Lardons, cuits', 28504],
  ['Saucisse de Toulouse, crue', 30110], ['Saucisse de Toulouse, cuite', 30011],
  ['Saucisse knack', 30742, 'knack'], ['Saucisson sec', 30300], ['Chorizo', 30315],

  // ----- Poissons et fruits de mer -----
  ['Saumon, cru', 26036], ['Saumon, cuit', 25996], ['Saumon fumé', 26037, 'saumonFume'],
  ['Thon, cru', 26053], ['Thon au naturel, en boîte, égoutté', 26039],
  ['Cabillaud, cru', 26043], ['Cabillaud, cuit', 25997],
  ['Colin (lieu jaune), cru', 26129], ['Colin (lieu jaune), cuit', 26192],
  ['Sardines à l’huile, en boîte, égouttées', 26034],
  ['Maquereau, cru', 26051], ['Truite, crue', 27008],
  ['Crevettes, crues', 10021], ['Crevettes, cuites', 10007],
  ['Surimi', 26046],

  // ----- Œufs -----
  ['Œuf, cru', 22000, 'oeuf'], ['Œuf dur', 22010, 'oeuf'], ['Blanc d’œuf, cru', 22001, 'blancOeuf'],

  // ----- Produits laitiers -----
  ['Lait demi-écrémé', 19041], ['Lait entier', 19023], ['Lait écrémé', 19050],
  ['Yaourt nature', 19593, 'yaourt'], ['Yaourt nature 0 %', 19594, 'yaourt'],
  ['Yaourt à la grecque, nature', 19860, 'yaourtGrec'],
  ['Spécialité laitière riche en protéines (type skyr), nature', 19724, 'yaourtGrec'],
  ['Fromage blanc 0 %', 19644], ['Fromage blanc 3 %', 19646],
  ['Petit-suisse nature', 19664, 'petitSuisse'],
  ['Crème fraîche 30 %', 19410, 'cuillereSoupe15'], ['Crème légère 15 %', 19436, 'cuillereSoupe15'],
  ['Emmental', 12115], ['Emmental râpé', 12118], ['Comté', 12110], ['Parmesan', 12120],
  ['Mozzarella', 19590], ['Camembert', 12001, 'camembert'], ['Feta', 12066],
  ['Fromage de chèvre, bûche', 12812],
  ['Boisson au soja, nature', 18900], ['Boisson à l’amande', 18111], ['Boisson à l’avoine, nature', 18899],

  // ----- Féculents -----
  ['Riz blanc, cru', 9100], ['Riz blanc, cuit', 9104],
  ['Riz complet, cru', 9102], ['Riz complet, cuit', 9103], ['Riz basmati, cuit', 9125],
  ['Pâtes, crues', 9810], ['Pâtes, cuites', 9811],
  ['Pâtes complètes, crues', 9870], ['Pâtes complètes, cuites', 9871],
  ['Semoule, crue', 9610], ['Semoule, cuite', 9683],
  ['Quinoa, cru', 9340], ['Quinoa, cuit', 9341],
  ['Boulgour, cru', 9690], ['Boulgour, cuit', 9691],
  ['Flocons d’avoine', 32140],
  ['Pomme de terre, crue', 4008], ['Pomme de terre, cuite à l’eau', 4003],
  ['Patate douce, crue', 4101], ['Patate douce, cuite', 4102],
  ['Frites, cuites au four', 4030], ['Frites, cuites en friteuse', 4032],
  ['Lentilles, crues', 20359], ['Lentilles, cuites', 20587],
  ['Pois chiches, crus', 20516], ['Pois chiches, en boîte, égouttés', 20532],
  ['Haricots rouges, en boîte, égouttés', 20524],
  ['Tofu nature', 20904],

  // ----- Pains et céréales -----
  ['Pain blanc, baguette', 7001, 'tranchePain'], ['Pain complet', 7110, 'tranchePain'],
  ['Pain de mie', 7200, 'trancheMie'], ['Pain de mie complet', 7111, 'trancheMie'],
  ['Biscotte', 7300, 'biscotte'], ['Tortilla de blé', 7815, 'tortilla'],
  ['Galette de riz soufflé', 7352, 'galetteRiz'],
  ['Croissant', 7615, 'croissant'], ['Pain au chocolat', 7730, 'painChoc'],
  ['Muesli', 32004], ['Pétales de maïs (corn flakes)', 32005],
  ['Farine de blé', 9435],

  // ----- Légumes (cru ou cuit) -----
  ['Brocoli, cru', 20057], ['Brocoli, cuit', 20351],
  ['Carotte, crue', 20009], ['Carotte, cuite', 20353],
  ['Courgette, crue', 20020], ['Courgette, cuite', 20021],
  ['Tomate, crue', 20276, 'tomate'], ['Tomate cerise, crue', 20172],
  ['Concombre, cru', 20019], ['Salade verte', 25604], ['Mâche', 20099],
  ['Épinards, crus', 20059], ['Épinards, cuits', 20027],
  ['Haricots verts, crus', 20061], ['Haricots verts, cuits', 20030],
  ['Poivron rouge, cru', 20087], ['Poivron rouge, cuit', 20088],
  ['Oignon, cru', 20034], ['Oignon, cuit', 20035],
  ['Champignon de Paris, cru', 20056], ['Champignon de Paris, cuit', 20102],
  ['Chou-fleur, cru', 20016], ['Chou-fleur, cuit', 20017],
  ['Aubergine, crue', 20053], ['Aubergine, cuite', 20002],
  ['Petits pois, cuits', 20037], ['Maïs doux, en boîte, égoutté', 20066],
  ['Poireau, cru', 20039], ['Poireau, cuit', 20327],
  ['Betterave rouge, cuite', 20003],

  // ----- Fruits -----
  ['Avocat', 13004, 'avocat'], ['Pomme', 13039, 'pomme'], ['Banane', 13005, 'banane'],
  ['Orange', 13034, 'orange'], ['Clémentine', 13024, 'clementine'], ['Kiwi', 13021, 'kiwi'],
  ['Poire', 13037, 'poire'], ['Pêche', 13043, 'peche'], ['Abricot', 13000, 'abricot'],
  ['Fraises', 13014], ['Framboises', 13015], ['Myrtilles', 13028],
  ['Raisin', 13395], ['Ananas', 13002], ['Mangue', 13025],
  ['Melon', 13026], ['Pastèque', 13036], ['Citron', 13009, 'citron'],
  ['Dattes séchées', 13011, 'datte'], ['Raisins secs', 13046], ['Abricots secs', 13001, 'abricot'],
  ['Compote de pomme', 13212], ['Compote de pomme allégée en sucres', 13151],

  // ----- Fruits à coque et graines -----
  ['Amandes', 15000], ['Noix', 15005], ['Noisettes', 15004],
  ['Cacahuètes, grillées, salées', 15002], ['Noix de cajou', 15054], ['Pistaches', 15044],
  ['Graines de chia', 15047], ['Beurre de cacahuète', 15202, 'cuillereSoupe15'],

  // ----- Matières grasses -----
  ['Huile d’olive', 17270, 'cuillereHuile'], ['Huile de colza', 17130, 'cuillereHuile'],
  ['Huile de tournesol', 17440, 'cuillereHuile'],
  ['Beurre doux', 16400, 'noisetteBeurre'], ['Margarine', 16590, 'noisetteBeurre'],

  // ----- Produits sucrés -----
  ['Sucre blanc', 31016, 'sucre'], ['Miel', 31008, 'cuillereCafe7'],
  ['Confiture de fraise', 31024, 'cuillereCafe7'],
  ['Chocolat noir 70 %', 31074, 'carreChoc'], ['Chocolat au lait', 31004, 'carreChoc'],
  ['Pâte à tartiner chocolat noisette', 31032, 'cuillereCafe7'],
  ['Biscuit petit beurre', 24015, 'petitBeurre'],
  ['Glace, en bac', 39515],

  // ----- Boissons -----
  ['Eau', 18066], ['Café, sans sucre', 18004], ['Thé, sans sucre', 18020],
  ['Jus d’orange, pur jus', 2070], ['Cola', 18018], ['Cola sans sucres', 18060],
  ['Bière', 5001], ['Vin rouge', 5214],

  // ----- Sauces et condiments -----
  ['Ketchup', 11008, 'cuillereSoupe15'], ['Mayonnaise', 11054, 'cuillereSoupe15'],
  ['Moutarde', 11013, 'cuillereSoupe15'], ['Sauce soja', 11104, 'cuillereSoupe15'],
  ['Vinaigrette', 11110, 'cuillereSoupe15'], ['Houmous', 25621, 'cuillereSoupe15'],
  ['Olives vertes', 13033]
];
