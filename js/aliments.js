// ============================================================
// aliments.js : la liste courte des aliments proposés dans la recherche
// ============================================================
// Chaque ligne : [nom affiché, code Ciqual, unités facultatives]
// Les kcal, protéines, glucides et lipides ne sont PAS écrits ici : l'appli les lit
// dans la table Ciqual 2025 (js/ciqual.js) grâce au code.
//
// Unités : une liste séparée par des virgules, chacune avec son poids en grammes pour CET aliment,
// par exemple 'cas 13, cac 4' (huile) ou 'oeuf' (poids par défaut ci-dessous).
// Ciqual ne donne pas le poids d'une unité : ces poids moyens (partie mangée) sont des
// estimations, à corriger ici si besoin. L'utilisateur peut aussi les modifier dans l'appli.
// Les grammes restent toujours proposés.

// Nom de l'unité au singulier, au pluriel, et poids par défaut en grammes
const UNITES = {
  // Cuisine
  cas:        ['cuillère à soupe', 'cuillères à soupe', 15],
  cac:        ['cuillère à café', 'cuillères à café', 5],
  pincee:     ['pincée', 'pincées', 0.5],
  // Portions (légumes mélangés)
  petite:     ['petite portion', 'petites portions', 100],
  moyenne:    ['portion moyenne', 'portions moyennes', 150],
  grande:     ['grande portion', 'grandes portions', 250],
  // À l'unité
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
  demiAvocat: ['demi-avocat', 'demi-avocats', 70, '½ avocat'], // 4e valeur : texte de la pastille
  citron:     ['citron', 'citrons', 60],
  datte:      ['datte', 'dattes', 8],
  tomate:     ['tomate', 'tomates', 120],
  tranche:    ['tranche', 'tranches', 30],
  biscotte:   ['biscotte', 'biscottes', 8],
  galette:    ['galette', 'galettes', 40],
  croissant:  ['croissant', 'croissants', 45],
  painChoc:   ['pain au chocolat', 'pains au chocolat', 65],
  biscuit:    ['biscuit', 'biscuits', 8],
  pot:        ['pot', 'pots', 125],
  petitSuisse:['petit-suisse', 'petits-suisses', 60],
  portion:    ['portion', 'portions', 30],
  saucisse:   ['saucisse', 'saucisses', 35],
  steakHache: ['steak haché', 'steaks hachés', 100],
  carre:      ['carré', 'carrés', 5],
  morceau:    ['morceau', 'morceaux', 5],
  noisette:   ['noisette', 'noisettes', 10],
  // Boissons : ici le nombre est en millilitres
  verre:      ['verre', 'verres', 200],
  canette:    ['canette', 'canettes', 330],
  demi:       ['demi', 'demis', 250],
  pinte:      ['pinte', 'pintes', 500],
  verreVin:   ['verre de vin', 'verres de vin', 125],
  shot:       ['shot', 'shots', 40],
  tasse:      ['tasse', 'tasses', 150]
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
  ['Jambon blanc', 28900, 'tranche 40'], ['Jambon cru', 28800, 'tranche 15'],
  ['Blanc de poulet en tranches', 28963, 'tranche 30'], ['Blanc de dinde en tranches', 28964, 'tranche 30'],
  ['Lardons, crus', 28501, 'cas 15'], ['Lardons, cuits', 28504, 'cas 12'],
  ['Saucisse de Toulouse, crue', 30110, 'saucisse 120'], ['Saucisse de Toulouse, cuite', 30011, 'saucisse 100'],
  ['Saucisse knack', 30742, 'saucisse'], ['Saucisson sec', 30300, 'tranche 5'], ['Chorizo', 30315, 'tranche 4'],

  // ----- Poissons et fruits de mer -----
  ['Saumon, cru', 26036], ['Saumon, cuit', 25996], ['Saumon fumé', 26037, 'tranche 25'],
  ['Thon, cru', 26053], ['Thon au naturel, en boîte, égoutté', 26039, 'cas 15'],
  ['Cabillaud, cru', 26043], ['Cabillaud, cuit', 25997],
  ['Colin (lieu jaune), cru', 26129], ['Colin (lieu jaune), cuit', 26192],
  ['Sardines à l’huile, en boîte, égouttées', 26034],
  ['Maquereau, cru', 26051], ['Truite, crue', 27008],
  ['Crevettes, crues', 10021], ['Crevettes, cuites', 10007],
  ['Surimi', 26046, 'tranche 15'],

  // ----- Œufs -----
  ['Œuf, cru', 22000, 'oeuf'], ['Œuf dur', 22010, 'oeuf'], ['Blanc d’œuf, cru', 22001, 'blancOeuf'],

  // ----- Produits laitiers -----
  ['Yaourt nature', 19593, 'pot'], ['Yaourt nature 0 %', 19594, 'pot'],
  ['Yaourt à la grecque, nature', 19860, 'pot 150, cas 20'],
  ['Spécialité laitière riche en protéines (type skyr), nature', 19724, 'pot 150, cas 20'],
  ['Fromage blanc 0 %', 19644, 'pot 100, cas 30'], ['Fromage blanc 3 %', 19646, 'pot 100, cas 30'],
  ['Petit-suisse nature', 19664, 'petitSuisse'],
  ['Crème fraîche épaisse 30 %', 19410, 'cas 15, cac 5'], ['Crème liquide 30 %', 19417, 'cas 15, cac 5'],
  ['Crème légère 15 %', 19436, 'cas 15, cac 5'],
  ['Emmental', 12115, 'portion'], ['Fromage râpé (emmental)', 12118, 'cas 7, pincee 2'],
  ['Comté', 12110, 'portion'], ['Parmesan (en morceau ou râpé)', 12120, 'cas 5, cac 2, pincee 1'],
  ['Mozzarella', 19590, 'portion 125'], ['Camembert', 12001, 'portion'], ['Feta', 12066, 'portion'],
  ['Fromage de chèvre, bûche', 12812, 'portion'],

  // ----- Féculents -----
  ['Riz blanc, cru', 9100], ['Riz blanc, cuit', 9104],
  ['Riz complet, cru', 9102], ['Riz complet, cuit', 9103], ['Riz basmati, cuit', 9125],
  ['Pâtes, crues', 9810], ['Pâtes, cuites', 9811],
  ['Pâtes complètes, crues', 9870], ['Pâtes complètes, cuites', 9871],
  ['Semoule, crue', 9610, 'cas 12'], ['Semoule, cuite', 9683],
  ['Quinoa, cru', 9340, 'cas 12'], ['Quinoa, cuit', 9341],
  ['Boulgour, cru', 9690, 'cas 12'], ['Boulgour, cuit', 9691],
  ['Flocons d’avoine', 32140, 'cas 10'],
  ['Pomme de terre, crue', 4008], ['Pomme de terre, cuite à l’eau', 4003],
  ['Patate douce, crue', 4101], ['Patate douce, cuite', 4102],
  ['Frites, cuites au four', 4030], ['Frites, cuites en friteuse', 4032],
  ['Lentilles, crues', 20359, 'cas 12'], ['Lentilles, cuites', 20587, 'cas 25'],
  ['Pois chiches, crus', 20516], ['Pois chiches, en boîte, égouttés', 20532, 'cas 25'],
  ['Haricots rouges, en boîte, égouttés', 20524, 'cas 25'],
  ['Tofu nature', 20904],

  // ----- Pains, céréales et pâtisserie -----
  ['Pain blanc, baguette', 7001, 'tranche'], ['Pain complet', 7110, 'tranche'],
  ['Pain de mie', 7200, 'tranche 25'], ['Pain de mie complet', 7111, 'tranche 25'],
  ['Biscotte', 7300, 'biscotte'], ['Tortilla de blé', 7815, 'galette'],
  ['Galette de riz soufflé', 7352, 'galette 8'],
  ['Croissant', 7615, 'croissant'], ['Pain au chocolat', 7730, 'painChoc'],
  ['Muesli', 32004, 'cas 10'], ['Pétales de maïs (corn flakes)', 32005, 'cas 5'],
  ['Farine de blé', 9435, 'cas 10, cac 3'], ['Chapelure', 7500, 'cas 8, cac 3'],
  ['Levure chimique', 11046, 'cac 4, pincee 1'],
  ['Cacao en poudre, non sucré', 18100, 'cas 6, cac 2'],

  // ----- Légumes (cru ou cuit) -----
  ['Légumes mélangés, surgelés', 20101, 'petite, moyenne, grande'],
  ['Macédoine de légumes, en boîte, égouttée', 20051, 'petite, moyenne, grande'],
  ['Poêlée de légumes, surgelée', 20262, 'petite, moyenne, grande'],
  ['Brocoli, cru', 20057], ['Brocoli, cuit', 20351],
  ['Carotte, crue', 20009], ['Carotte, cuite', 20353],
  ['Courgette, crue', 20020], ['Courgette, cuite', 20021],
  ['Tomate, crue', 20276, 'tomate'], ['Tomate cerise, crue', 20172],
  ['Concombre, cru', 20019], ['Salade verte', 25604], ['Mâche', 20099],
  ['Épinards, crus', 20059], ['Épinards, cuits', 20027],
  ['Haricots verts, crus', 20061], ['Haricots verts, cuits', 20030],
  ['Poivron rouge, cru', 20087], ['Poivron rouge, cuit', 20088],
  ['Oignon, cru', 20034, 'cas 10'], ['Oignon, cuit', 20035],
  ['Champignon de Paris, cru', 20056], ['Champignon de Paris, cuit', 20102],
  ['Chou-fleur, cru', 20016], ['Chou-fleur, cuit', 20017],
  ['Aubergine, crue', 20053], ['Aubergine, cuite', 20002],
  ['Petits pois, cuits', 20037, 'cas 20'], ['Maïs doux, en boîte, égoutté', 20066, 'cas 20'],
  ['Poireau, cru', 20039], ['Poireau, cuit', 20327],
  ['Betterave rouge, cuite', 20003],

  // ----- Fruits -----
  ['Avocat', 13004, 'avocat, demiAvocat'], ['Pomme', 13039, 'pomme'], ['Banane', 13005, 'banane'],
  ['Orange', 13034, 'orange'], ['Clémentine', 13024, 'clementine'], ['Kiwi', 13021, 'kiwi'],
  ['Poire', 13037, 'poire'], ['Pêche', 13043, 'peche'], ['Abricot', 13000, 'abricot'],
  ['Fraises', 13014], ['Framboises', 13015], ['Myrtilles', 13028, 'cas 10'],
  ['Raisin', 13395], ['Ananas', 13002], ['Mangue', 13025],
  ['Melon', 13026], ['Pastèque', 13036], ['Citron', 13009, 'citron'],
  ['Dattes séchées', 13011, 'datte'], ['Raisins secs', 13046, 'cas 10'], ['Abricots secs', 13001, 'abricot 8'],
  ['Compote de pomme', 13212, 'pot 100, cas 20'], ['Compote de pomme allégée en sucres', 13151, 'pot 100, cas 20'],

  // ----- Fruits à coque et graines -----
  ['Amandes', 15000, 'cas 10'], ['Noix', 15005, 'cas 8'], ['Noisettes', 15004, 'cas 10'],
  ['Cacahuètes, grillées, salées', 15002, 'cas 10'], ['Noix de cajou', 15054, 'cas 10'], ['Pistaches', 15044, 'cas 10'],
  ['Graines de chia', 15047, 'cas 12, cac 4'], ['Beurre de cacahuète', 15202, 'cas 15, cac 5'],

  // ----- Matières grasses -----
  ['Huile d’olive', 17270, 'cas 13, cac 4'], ['Huile de colza', 17130, 'cas 13, cac 4'],
  ['Huile de tournesol', 17440, 'cas 13, cac 4'],
  ['Beurre doux', 16400, 'noisette, cac 5, cas 15'], ['Beurre demi-sel', 16402, 'noisette, cac 5, cas 15'],
  ['Margarine', 16590, 'noisette, cac 5, cas 15'],

  // ----- Produits sucrés -----
  ['Sucre blanc', 31016, 'morceau, cac 5, cas 15, pincee 0.5'], ['Sucre roux', 31017, 'cac 5, cas 15, pincee 0.5'],
  ['Miel', 31008, 'cac 7, cas 20'], ['Confiture de fraise', 31024, 'cac 7, cas 20'],
  ['Chocolat noir 70 %', 31074, 'carre'], ['Chocolat au lait', 31004, 'carre'],
  ['Pâte à tartiner chocolat noisette', 31032, 'cac 7, cas 20'],
  ['Biscuit petit beurre', 24015, 'biscuit'],
  ['Glace, en bac', 39515, 'cas 20'],

  // ----- Sauces, condiments et assaisonnements -----
  ['Ketchup', 11008, 'cas 15, cac 5'], ['Mayonnaise', 11054, 'cas 15, cac 5'],
  ['Mayonnaise allégée', 11079, 'cas 15, cac 5'],
  ['Moutarde', 11013, 'cac 5, cas 15'], ['Sauce soja', 11104, 'cas 15, cac 5'],
  ['Vinaigrette', 11110, 'cas 15, cac 5'], ['Vinaigre', 11018, 'cas 15, cac 5'],
  ['Sauce tomate (aux petits légumes)', 11207, 'cas 15'], ['Sauce bolognaise', 11114, 'cas 20'],
  ['Sauce béchamel', 11101, 'cas 15'], ['Sauce pesto', 11179, 'cas 15, cac 5'],
  ['Sauce barbecue', 11100, 'cas 15, cac 5'],
  ['Lait de coco', 18041, 'cas 15'],
  ['Houmous', 25621, 'cas 15'], ['Olives vertes', 13033, 'cas 10'],
  ['Sel', 11058, 'pincee 0.5, cac 6'], ['Poivre noir', 11015, 'pincee 0.2, cac 2']
];

// ----- Les boissons, par groupe -----
// Même écriture : [nom, code Ciqual, unités]. Les unités sont en millilitres.
// Ciqual donne ses valeurs pour 100 g. « densite » (grammes pour 1 ml) sert à passer des ml aux grammes :
// environ 1 pour l'eau, le lait, la bière et le vin, 1,04 pour les boissons sucrées, 0,95 pour les alcools forts.
// « zero » : comptées 0 kcal (eau, café et thé sans sucre ni lait), même si Ciqual indique quelques kcal.
const LISTE_BOISSONS = [
  { groupe: 'Eau, café, thé', zero: true, liste: [
    ['Eau', 18066, 'verre'], ['Eau gazeuse', 18046, 'verre'],
    ['Café, sans sucre', 18004, 'tasse'], ['Café expresso, sans sucre', 18071, 'tasse 50'], ['Café décaféiné, sans sucre', 18070, 'tasse'],
    ['Thé, sans sucre', 18020, 'tasse'], ['Thé vert, sans sucre', 18155, 'tasse'], ['Infusion, sans sucre', 18022, 'tasse']] },
  { groupe: 'Lait et boissons chaudes au lait', liste: [
    ['Lait demi-écrémé', 19041, 'verre, tasse, cas 15'], ['Lait entier', 19023, 'verre, tasse, cas 15'], ['Lait écrémé', 19050, 'verre, tasse, cas 15'],
    ['Café au lait ou cappuccino, sans sucre', 18151, 'tasse'], ['Chocolat chaud', 18104, 'tasse'],
    ['Boisson au soja, nature', 18900, 'verre, tasse'], ['Boisson à l’amande', 18111, 'verre, tasse'], ['Boisson à l’avoine, nature', 18899, 'verre, tasse']] },
  { groupe: 'Sodas', densite: 1.04, liste: [
    ['Cola', 18018, 'canette, verre'], ['Soda aux fruits', 18019, 'canette, verre'], ['Soda sans fruit, sucré', 18026, 'canette, verre'],
    ['Limonade', 18010, 'canette, verre'], ['Tonic', 18344, 'canette, verre'], ['Diabolo', 18039, 'verre, canette'],
    ['Thé glacé', 18075, 'canette, verre'], ['Sirop dilué dans l’eau', 18058, 'verre']] },
  { groupe: 'Sodas zéro', liste: [
    ['Cola sans sucres', 18060, 'canette, verre'], ['Soda aux fruits sans sucres', 18340, 'canette, verre'], ['Limonade sans sucres', 18035, 'canette, verre'],
    ['Tonic sans sucres', 18013, 'canette, verre'], ['Thé glacé sans sucres', 18065, 'canette, verre']] },
  { groupe: 'Boissons énergisantes et pour le sport', densite: 1.04, liste: [
    ['Boisson énergisante', 18352, 'canette 250, verre'], ['Boisson pour le sport', 18348, 'verre']] },
  { groupe: 'Boissons énergisantes zéro', liste: [['Boisson énergisante sans sucres', 18353, 'canette 250, verre']] },
  { groupe: 'Jus de fruits', densite: 1.04, liste: [
    ['Jus d’orange, pur jus', 2070, 'verre'], ['Jus de pomme, pur jus', 2074, 'verre'], ['Jus de raisin, pur jus', 2016, 'verre'],
    ['Jus d’ananas, pur jus', 2073, 'verre'], ['Jus de pamplemousse, pur jus', 2027, 'verre'], ['Jus multifruit, pur jus', 2035, 'verre'],
    ['Nectar multifruit', 2061, 'verre'], ['Nectar d’abricot', 2043, 'verre'], ['Smoothie', 2500, 'verre'],
    ['Jus de tomate', 2053, 'verre'], ['Eau de coco', 18011, 'verre']] },
  { groupe: 'Bières et cidres', liste: [
    ['Bière', 5001, 'demi, pinte, canette'], ['Bière spéciale (5-6°)', 5010, 'demi, pinte, canette'], ['Bière forte (plus de 8°)', 5002, 'demi, pinte, canette'],
    ['Bière blanche', 5009, 'demi, pinte, canette'], ['Bière brune', 5000, 'demi, pinte, canette'], ['Bière sans alcool', 5030, 'demi, pinte, canette'],
    ['Panaché', 5004, 'demi, pinte, canette'],
    ['Cidre brut', 5006, 'verre, tasse, canette'], ['Cidre doux', 5007, 'verre, tasse, canette']] },
  { groupe: 'Vins', liste: [
    ['Vin rouge', 5214, 'verreVin'], ['Vin blanc sec', 5215, 'verreVin'], ['Vin rosé', 5216, 'verreVin'],
    ['Champagne', 5207, 'verreVin'], ['Vin mousseux', 5201, 'verreVin'], ['Vin doux', 1006, 'verreVin']] },
  { groupe: 'Alcools forts', densite: 0.95, liste: [
    ['Rhum', 1004, 'shot'], ['Vodka', 1008, 'shot'], ['Whisky', 1005, 'shot'], ['Gin', 1002, 'shot'], ['Pastis, pur', 1000, 'shot 20'],
    ['Cognac ou armagnac', 1023, 'shot'], ['Eau-de-vie de fruits', 1001, 'shot']] },
  { groupe: 'Liqueurs, cocktails et apéritifs', liste: [
    ['Liqueur', 1003, 'shot'], ['Cocktail au rhum', 1012, 'verre'], ['Cocktail au whisky', 1013, 'verre'], ['Punch', 1022, 'verre'],
    ['Sangria', 1017, 'verre'], ['Kir', 1018, 'verreVin'], ['Kir royal', 1019, 'verreVin'],
    ['Vermouth ou apéritif à base de vin', 1007, 'verreVin 60'], ['Cocktail sans alcool', 2008, 'verre']] }
];
