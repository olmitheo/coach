// ============================================================
// restaurant.js : les anciens plats de restaurant (retirés de l'appli)
// ============================================================
// Ils ne sont plus proposés nulle part. Ce fichier sert seulement à afficher
// les plats de restaurant déjà enregistrés dans tes repas avant leur suppression.
//
// Les valeurs pour 100 g viennent des plats de la table Ciqual (codes ci-dessous).
// Seuls les poids des portions sont des estimations : un plat de restaurant varie beaucoup,
// c'est pourquoi ces plats sont marqués « estimation » dans l'appli.
//
// composants : [code Ciqual, grammes dans la portion moyenne]. Quand Ciqual n'a pas le plat
// (le tacos, par exemple), on l'assemble à partir de ses ingrédients Ciqual.
// portions : [nom au singulier, nom au pluriel, poids en grammes], de la plus petite à la plus grande.

const PLATS_RESTAURANT = [
  { id: 'r01', nom: 'Burger et frites, au restaurant', composants: [['c25414', 250], ['c4032', 150]],
    portions: [['petite assiette', 'petites assiettes', 280], ['assiette moyenne', 'assiettes moyennes', 400], ['grande assiette', 'grandes assiettes', 550]] },
  { id: 'r02', nom: 'Menu fast-food (burger et frites)', composants: [['c25413', 110], ['c4032', 115]],
    portions: [['petit menu', 'petits menus', 190], ['menu moyen', 'menus moyens', 225], ['grand menu', 'grands menus', 300]] },
  { id: 'r03', nom: 'Pizza', composants: [['c25516', 420]],
    portions: [['petite pizza (26 cm)', 'petites pizzas (26 cm)', 320], ['pizza moyenne (30 cm)', 'pizzas moyennes (30 cm)', 420], ['grande pizza (33 cm)', 'grandes pizzas (33 cm)', 520]] },
  { id: 'r04', nom: 'Kebab en pain pita, crudités', composants: [['c25428', 330]],
    portions: [['petit kebab', 'petits kebabs', 250], ['kebab moyen', 'kebabs moyens', 330], ['grand kebab', 'grands kebabs', 420]] },
  { id: 'r05', nom: 'Kebab en baguette, crudités', composants: [['c25429', 350]],
    portions: [['petit kebab', 'petits kebabs', 280], ['kebab moyen', 'kebabs moyens', 350], ['grand kebab', 'grands kebabs', 450]] },
  { id: 'r06', nom: 'Frites, portion de restaurant', composants: [['c4032', 120]],
    portions: [['petite portion', 'petites portions', 80], ['portion moyenne', 'portions moyennes', 120], ['grande portion', 'grandes portions', 170]] },
  { id: 'r07', nom: 'Sushis et makis', composants: [['c25456', 300]],
    portions: [['plateau de 8 pièces', 'plateaux de 8 pièces', 200], ['plateau de 12 pièces', 'plateaux de 12 pièces', 300], ['plateau de 18 pièces', 'plateaux de 18 pièces', 450]] },
  { id: 'r08', nom: 'Pâtes à la carbonara', composants: [['c25135', 400]],
    portions: [['petite assiette', 'petites assiettes', 300], ['assiette moyenne', 'assiettes moyennes', 400], ['grande assiette', 'grandes assiettes', 500]] },
  { id: 'r09', nom: 'Pâtes à la bolognaise', composants: [['c25085', 400]],
    portions: [['petite assiette', 'petites assiettes', 300], ['assiette moyenne', 'assiettes moyennes', 400], ['grande assiette', 'grandes assiettes', 500]] },
  { id: 'r10', nom: 'Lasagnes à la bolognaise', composants: [['c25081', 350]],
    portions: [['petite part', 'petites parts', 250], ['part moyenne', 'parts moyennes', 350], ['grande part', 'grandes parts', 450]] },
  // Pas de tacos dans Ciqual : galette de blé, poulet grillé, frites, sauce fromagère et sauce algérienne
  { id: 'r11', nom: 'Tacos (galette, poulet, frites, sauce fromagère)', composants: [['c7815', 90], ['c36018', 120], ['c4032', 120], ['c11189', 80], ['c11240', 20]],
    portions: [['tacos taille S', 'tacos taille S', 330], ['tacos taille M', 'tacos taille M', 430], ['tacos taille L', 'tacos taille L', 600]] },
  { id: 'r12', nom: 'Salade César au poulet', composants: [['c25628', 350]],
    portions: [['petite salade', 'petites salades', 250], ['salade moyenne', 'salades moyennes', 350], ['grande salade', 'grandes salades', 450]] },
  { id: 'r13', nom: 'Croque-monsieur', composants: [['c25547', 200]],
    portions: [['petit croque', 'petits croques', 130], ['croque moyen', 'croques moyens', 200], ['grand croque', 'grands croques', 280]] },
  { id: 'r14', nom: 'Panini jambon cru, mozzarella', composants: [['c25434', 230]],
    portions: [['petit panini', 'petits paninis', 180], ['panini moyen', 'paninis moyens', 230], ['grand panini', 'grands paninis', 280]] },
  { id: 'r15', nom: 'Sandwich baguette', composants: [['c25522', 250]],
    portions: [['petit sandwich', 'petits sandwichs', 180], ['sandwich moyen', 'sandwichs moyens', 250], ['grand sandwich', 'grands sandwichs', 320]] },
  { id: 'r16', nom: 'Wrap poulet, crudités', composants: [['c25647', 200]],
    portions: [['petit wrap', 'petits wraps', 150], ['wrap moyen', 'wraps moyens', 200], ['grand wrap', 'grands wraps', 280]] },
  { id: 'r17', nom: 'Couscous royal', composants: [['c25127', 500]],
    portions: [['petite assiette', 'petites assiettes', 350], ['assiette moyenne', 'assiettes moyennes', 500], ['grande assiette', 'grandes assiettes', 650]] },
  { id: 'r18', nom: 'Nuggets de poulet', composants: [['c36027', 105]],
    portions: [['boîte de 4', 'boîtes de 4', 70], ['boîte de 6', 'boîtes de 6', 105], ['boîte de 9', 'boîtes de 9', 160]] },
  { id: 'r19', nom: 'Hot-dog', composants: [['c25403', 160]],
    portions: [['petit hot-dog', 'petits hot-dogs', 120], ['hot-dog moyen', 'hot-dogs moyens', 160], ['grand hot-dog', 'grands hot-dogs', 220]] },
  { id: 'r20', nom: 'Quiche lorraine, une part', composants: [['c25405', 170]],
    portions: [['petite part', 'petites parts', 120], ['part moyenne', 'parts moyennes', 170], ['grande part', 'grandes parts', 230]] },
  { id: 'r21', nom: 'Burrito au bœuf', composants: [['c25459', 350]],
    portions: [['petit burrito', 'petits burritos', 250], ['burrito moyen', 'burritos moyens', 350], ['grand burrito', 'grands burritos', 450]] },
  { id: 'r22', nom: 'Riz cantonais', composants: [['c25088', 300]],
    portions: [['petite portion', 'petites portions', 200], ['portion moyenne', 'portions moyennes', 300], ['grande portion', 'grandes portions', 400]] },
  { id: 'r23', nom: 'Nems', composants: [['c25674', 160]],
    portions: [['assiette de 2 nems', 'assiettes de 2 nems', 80], ['assiette de 4 nems', 'assiettes de 4 nems', 160], ['assiette de 6 nems', 'assiettes de 6 nems', 240]] },
  { id: 'r24', nom: 'Poulet au curry et riz', composants: [['c25174', 200], ['c9104', 150]],
    portions: [['petite assiette', 'petites assiettes', 250], ['assiette moyenne', 'assiettes moyennes', 350], ['grande assiette', 'grandes assiettes', 450]] },
  { id: 'r25', nom: 'Chili con carne et riz', composants: [['c25111', 250], ['c9104', 150]],
    portions: [['petite assiette', 'petites assiettes', 300], ['assiette moyenne', 'assiettes moyennes', 400], ['grande assiette', 'grandes assiettes', 500]] }
];

// On calcule les valeurs pour 100 g de chaque plat à partir de ses composants Ciqual
const ALIMENTS_RESTAURANT = (() => {
  const ciqual = new Map(CIQUAL.map((a) => [a[0], a]));
  return PLATS_RESTAURANT.map((plat) => {
    const total = { poids: 0, kcal: 0, p: 0, g: 0, l: 0 };
    plat.composants.forEach(([code, grammes]) => {
      const [, , kcal, p, g, l] = ciqual.get(code);
      total.poids += grammes;
      total.kcal += kcal * grammes / 100; total.p += p * grammes / 100;
      total.g += g * grammes / 100; total.l += l * grammes / 100;
    });
    const pour100 = (x) => Math.round(x / total.poids * 1000) / 10;
    return {
      id: plat.id, nom: plat.nom, estimation: true, source: 'restaurant',
      kcal: Math.round(total.kcal / total.poids * 100), p: pour100(total.p), g: pour100(total.g), l: pour100(total.l)
    };
  });
})();
