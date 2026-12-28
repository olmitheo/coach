import type { RepasId } from "@/lib/types";

// Les 30 recettes des menus, recopiées de l'ancienne appli.
// Les kcal ne sont pas écrites ici : elles sont calculées avec Ciqual, comme le reste de l'appli.
// Les quantités sont celles d'une portion de base : quantites.ts les ajuste à l'objectif du jour.

export type Recette = {
  id: string;
  repas: RepasId;
  nom: string;
  /** Temps de préparation, en minutes */
  min: number;
  /** [aliment, grammes crus] */
  ingredients: [string, number][];
  etapes: string[];
  /** À préparer la veille au soir */
  veille?: boolean;
};

export const RECETTES: Recette[] = [
  { id: 'porridge', repas: 'petitdej', nom: "Porridge banane et cacahuète", min: 8,
    // Flocons d’avoine ; Lait demi-écrémé ; Banane ; Beurre de cacahuète
    ingredients: [['c32140', 60], ['c19041', 250], ['c13005', 100], ['c15202', 12]],
    etapes: ["Mets les flocons et le lait dans une casserole.", "Fais chauffer 5 minutes à feu doux en remuant, jusqu’à ce que ça épaississe.", "Verse dans un bol, ajoute la banane en rondelles et le beurre de cacahuète."] },
  { id: 'skyr-muesli', repas: 'petitdej', nom: "Bol de skyr, muesli et framboises", min: 3,
    // Spécialité laitière riche en protéines (type skyr), nature ; Muesli ; Framboises ; Miel
    ingredients: [['c19724', 250], ['c32004', 50], ['c13015', 100], ['c31008', 10]],
    etapes: ["Verse le skyr dans un bol.", "Ajoute le muesli, les framboises et le miel."] },
  { id: 'tartines-oeufs', repas: 'petitdej', nom: "Tartines, œufs brouillés et orange", min: 10,
    // Pain complet ; Œuf, cru ; Beurre doux ; Orange
    ingredients: [['c7110', 80], ['c22000', 120], ['c16400', 8], ['c13034', 150]],
    etapes: ["Fais griller le pain.", "Bats les œufs et fais-les cuire à feu doux dans le beurre, en remuant, jusqu’à ce qu’ils soient pris.", "Sers les œufs sur le pain, avec l’orange à côté."] },
  { id: 'pancakes', repas: 'petitdej', nom: "Pancakes banane et avoine", min: 15,
    // Banane ; Œuf, cru ; Flocons d’avoine ; Yaourt nature ; Miel
    ingredients: [['c13005', 120], ['c22000', 120], ['c32140', 50], ['c19593', 100], ['c31008', 10]],
    etapes: ["Écrase la banane, puis mélange-la avec les œufs et les flocons.", "Fais cuire de petits pancakes dans une poêle antiadhésive, 2 à 3 minutes de chaque côté.", "Sers avec le yaourt et le miel."] },
  { id: 'tartines-fromage-blanc', repas: 'petitdej', nom: "Tartines fromage blanc, miel et kiwi", min: 5,
    // Pain complet ; Fromage blanc 3 % ; Miel ; Kiwi
    ingredients: [['c7110', 80], ['c19646', 200], ['c31008', 15], ['c13021', 150]],
    etapes: ["Fais griller le pain.", "Étale une partie du fromage blanc sur les tartines et mets le miel dessus.", "Mange le reste du fromage blanc avec le kiwi en morceaux."] },
  { id: 'overnight', repas: 'petitdej', nom: "Overnight oats pomme et chia", min: 5, veille: true,
    // Flocons d’avoine ; Lait demi-écrémé ; Yaourt nature ; Graines de chia ; Pomme
    ingredients: [['c32140', 55], ['c19041', 150], ['c19593', 125], ['c15047', 10], ['c13039', 120]],
    etapes: ["La veille : mélange les flocons, le lait, le yaourt et les graines de chia dans un bocal.", "Ferme et laisse au frigo toute la nuit.", "Le matin : ajoute la pomme en petits dés."] },
  { id: 'tartine-avocat', repas: 'petitdej', nom: "Tartine avocat et œuf", min: 10,
    // Pain complet ; Avocat ; Œuf, cru ; Tomate cerise, crue
    ingredients: [['c7110', 80], ['c13004', 60], ['c22000', 120], ['c20172', 80]],
    etapes: ["Fais cuire les œufs dans l’eau bouillante, 9 à 10 minutes pour des œufs durs.", "Fais griller le pain et écrase l’avocat dessus.", "Ajoute les œufs en tranches et les tomates cerises."] },
  { id: 'poulet-riz', repas: 'dejeuner', nom: "Poulet, riz et brocoli", min: 25,
    // Poulet, blanc, cru ; Riz blanc, cru ; Brocoli, cru ; Huile d’olive
    ingredients: [['c36017', 160], ['c9100', 80], ['c20057', 200], ['c17270', 10]],
    etapes: ["Fais cuire le riz dans l’eau bouillante, le temps indiqué sur le paquet.", "Fais cuire le brocoli à la vapeur ou à l’eau, 6 à 8 minutes.", "Coupe le poulet en morceaux et fais-le dorer dans l’huile 8 à 10 minutes : il ne doit plus être rose à l’intérieur.", "Mélange le tout."] },
  { id: 'pates-thon', repas: 'dejeuner', nom: "Pâtes au thon et à la tomate", min: 15,
    // Pâtes, crues ; Thon au naturel, en boîte, égoutté ; Sauce tomate (aux petits légumes) ; Parmesan (en morceau ou râpé) ; Huile d’olive
    ingredients: [['c9810', 90], ['c26039', 120], ['c11207', 150], ['c12120', 15], ['c17270', 5]],
    etapes: ["Fais cuire les pâtes dans l’eau bouillante, le temps indiqué sur le paquet.", "Fais chauffer la sauce tomate avec l’huile et le thon égoutté.", "Mélange avec les pâtes et ajoute le parmesan."] },
  { id: 'wrap-poulet', repas: 'dejeuner', nom: "Wrap poulet et crudités", min: 10,
    // Tortilla de blé ; Blanc de poulet en tranches ; Tomate, crue ; Salade verte ; Yaourt à la grecque, nature ; Emmental
    ingredients: [['c7815', 120], ['c28963', 100], ['c20276', 100], ['c25604', 40], ['c19860', 40], ['c12115', 20]],
    etapes: ["Étale le yaourt sur les tortillas.", "Ajoute le poulet, la tomate en tranches, la salade et l’emmental.", "Roule bien serré et coupe en deux."] },
  { id: 'salade-pois-chiches', repas: 'dejeuner', nom: "Salade de pois chiches et feta", min: 10,
    // Pois chiches, en boîte, égouttés ; Feta ; Concombre, cru ; Tomate, crue ; Huile d’olive ; Pain complet
    ingredients: [['c20532', 200], ['c12066', 60], ['c20019', 120], ['c20276', 120], ['c17270', 8], ['c7110', 40]],
    etapes: ["Rince et égoutte les pois chiches.", "Coupe le concombre, la tomate et la feta en dés.", "Mélange avec l’huile et sers avec le pain."] },
  { id: 'boeuf-quinoa', repas: 'dejeuner', nom: "Bœuf haché, quinoa et haricots verts", min: 25,
    // Bœuf haché 5 %, cru ; Quinoa, cru ; Haricots verts, crus ; Huile d’olive
    ingredients: [['c6250', 150], ['c9340', 75], ['c20061', 200], ['c17270', 10]],
    etapes: ["Fais cuire le quinoa rincé dans l’eau bouillante, le temps indiqué sur le paquet.", "Fais cuire les haricots verts à l’eau bouillante, 8 à 10 minutes.", "Fais cuire le bœuf haché dans l’huile, à cœur, puis mélange le tout."] },
  { id: 'omelette', repas: 'dejeuner', nom: "Omelette, pommes de terre et salade", min: 25,
    // Œuf, cru ; Pomme de terre, crue ; Salade verte ; Huile d’olive ; Emmental
    ingredients: [['c22000', 180], ['c4008', 280], ['c25604', 60], ['c17270', 8], ['c12115', 20]],
    etapes: ["Épluche les pommes de terre et coupe-les en petits dés.", "Fais-les cuire dans la moitié de l’huile 15 minutes, à couvert, en remuant.", "Bats les œufs, verse-les dans une poêle avec le reste d’huile, ajoute l’emmental et laisse prendre.", "Sers avec la salade."] },
  { id: 'boulgour-dinde', repas: 'dejeuner', nom: "Boulgour, dinde et courgette", min: 20,
    // Dinde, escalope, crue ; Boulgour, cru ; Courgette, crue ; Huile d’olive ; Citron
    ingredients: [['c36304', 160], ['c9690', 80], ['c20020', 200], ['c17270', 10], ['c13009', 15]],
    etapes: ["Fais cuire le boulgour dans l’eau bouillante, le temps indiqué sur le paquet.", "Fais revenir la courgette en rondelles dans la moitié de l’huile, 8 minutes.", "Fais cuire la dinde dans le reste d’huile, 4 à 5 minutes de chaque côté, jusqu’à ce qu’elle ne soit plus rose.", "Ajoute le citron et sers ensemble."] },
  { id: 'riz-crevettes', repas: 'dejeuner', nom: "Riz sauté aux crevettes et petits pois", min: 20,
    // Riz blanc, cru ; Crevettes, crues ; Petits pois, cuits ; Œuf, cru ; Sauce soja ; Huile de colza
    ingredients: [['c9100', 80], ['c10021', 160], ['c20037', 100], ['c22000', 60], ['c11104', 12], ['c17130', 8]],
    etapes: ["Fais cuire le riz, puis égoutte-le bien.", "Fais cuire les crevettes dans l’huile, 3 à 4 minutes, jusqu’à ce qu’elles soient bien roses.", "Ajoute les petits pois, puis l’œuf battu, et remue jusqu’à ce qu’il soit cuit.", "Ajoute le riz et la sauce soja, mélange 2 minutes."] },
  { id: 'fb-pomme', repas: 'collation', nom: "Fromage blanc, pomme et amandes", min: 3,
    // Fromage blanc 0 % ; Pomme ; Amandes
    ingredients: [['c19644', 200], ['c13039', 150], ['c15000', 12]],
    etapes: ["Verse le fromage blanc dans un bol.", "Ajoute la pomme en dés et les amandes."] },
  { id: 'skyr-myrtilles', repas: 'collation', nom: "Skyr et myrtilles", min: 2,
    // Spécialité laitière riche en protéines (type skyr), nature ; Myrtilles ; Miel
    ingredients: [['c19724', 200], ['c13028', 100], ['c31008', 8]],
    etapes: ["Verse le skyr dans un bol.", "Ajoute les myrtilles et le miel."] },
  { id: 'banane-cacahuete', repas: 'collation', nom: "Banane et beurre de cacahuète", min: 2,
    // Banane ; Beurre de cacahuète
    ingredients: [['c13005', 120], ['c15202', 15]],
    etapes: ["Coupe la banane en deux dans la longueur.", "Étale le beurre de cacahuète dessus."] },
  { id: 'tartine-jambon', repas: 'collation', nom: "Tartine jambon et petit-suisse", min: 5,
    // Pain complet ; Jambon blanc ; Petit-suisse nature
    ingredients: [['c7110', 50], ['c28900', 40], ['c19664', 60]],
    etapes: ["Fais griller le pain.", "Étale le petit-suisse et pose le jambon dessus."] },
  { id: 'smoothie', repas: 'collation', nom: "Smoothie banane et lait", min: 5,
    // Banane ; Lait demi-écrémé ; Flocons d’avoine
    ingredients: [['c13005', 120], ['c19041', 250], ['c32140', 15]],
    etapes: ["Mets la banane, le lait et les flocons dans un mixeur.", "Mixe jusqu’à ce que ce soit lisse."] },
  { id: 'saumon', repas: 'diner', nom: "Saumon, pommes de terre et haricots verts", min: 30,
    // Saumon, cru ; Pomme de terre, crue ; Haricots verts, crus ; Huile d’olive
    ingredients: [['c26036', 130], ['c4008', 250], ['c20061', 200], ['c17270', 5]],
    etapes: ["Fais cuire les pommes de terre à l’eau, 20 à 25 minutes.", "Fais cuire les haricots verts à l’eau bouillante, 8 à 10 minutes.", "Fais cuire le saumon dans l’huile, 4 à 5 minutes de chaque côté.", "Sers ensemble."] },
  { id: 'chili', repas: 'diner', nom: "Chili au bœuf et haricots rouges", min: 30,
    // Bœuf haché 5 %, cru ; Haricots rouges, en boîte, égouttés ; Tomate, crue ; Poivron rouge, cru ; Oignon, cru ; Riz blanc, cru ; Huile d’olive
    ingredients: [['c6250', 130], ['c20524', 120], ['c20276', 200], ['c20087', 80], ['c20034', 50], ['c9100', 50], ['c17270', 8]],
    etapes: ["Fais revenir l’oignon et le poivron émincés dans l’huile, 5 minutes.", "Ajoute le bœuf haché et fais-le bien cuire.", "Ajoute la tomate en dés et les haricots rouges, laisse mijoter 15 minutes.", "Pendant ce temps, fais cuire le riz, puis sers ensemble."] },
  { id: 'curry-poulet', repas: 'diner', nom: "Curry de poulet au lait de coco", min: 25,
    // Poulet, blanc, cru ; Riz blanc, cru ; Lait de coco ; Courgette, crue ; Oignon, cru ; Huile d’olive
    ingredients: [['c36017', 150], ['c9100', 65], ['c18041', 70], ['c20020', 150], ['c20034', 50], ['c17270', 5]],
    etapes: ["Fais cuire le riz.", "Fais revenir l’oignon dans l’huile, ajoute le poulet en morceaux et fais-le dorer 6 minutes.", "Ajoute la courgette en dés et le lait de coco, avec du curry en poudre si tu en as.", "Laisse mijoter 10 minutes : le poulet ne doit plus être rose à l’intérieur."] },
  { id: 'cabillaud', repas: 'diner', nom: "Cabillaud, semoule et légumes", min: 20,
    // Cabillaud, cru ; Semoule, crue ; Courgette, crue ; Tomate, crue ; Huile d’olive
    ingredients: [['c26043', 180], ['c9610', 75], ['c20020', 150], ['c20276', 120], ['c17270', 12]],
    etapes: ["Fais revenir la courgette et la tomate en dés dans la moitié de l’huile, 10 minutes.", "Fais cuire le cabillaud dans le reste d’huile, 3 à 4 minutes de chaque côté : il doit se défaire facilement.", "Verse le même volume d’eau bouillante sur la semoule, couvre 5 minutes et égrène à la fourchette."] },
  { id: 'lentilles', repas: 'diner', nom: "Lentilles, carottes et œufs", min: 35,
    // Lentilles, crues ; Carotte, crue ; Oignon, cru ; Œuf, cru ; Huile d’olive
    ingredients: [['c20359', 80], ['c20009', 150], ['c20034', 50], ['c22000', 120], ['c17270', 8]],
    etapes: ["Rince les lentilles.", "Fais revenir l’oignon et la carotte en rondelles dans l’huile, 5 minutes.", "Ajoute les lentilles et trois fois leur volume d’eau, laisse cuire 25 minutes environ.", "Fais cuire les œufs 9 à 10 minutes dans l’eau bouillante et pose-les dessus."] },
  { id: 'fajitas', repas: 'diner', nom: "Fajitas de bœuf aux poivrons", min: 20,
    // Tortilla de blé ; Bœuf haché 5 %, cru ; Poivron rouge, cru ; Oignon, cru ; Yaourt à la grecque, nature ; Huile d’olive
    ingredients: [['c7815', 80], ['c6250', 140], ['c20087', 150], ['c20034', 60], ['c19860', 40], ['c17270', 8]],
    etapes: ["Fais revenir l’oignon et le poivron en lamelles dans l’huile, 8 minutes.", "Ajoute le bœuf haché et fais-le bien cuire.", "Réchauffe les tortillas, garnis-les et ajoute le yaourt."] },
  { id: 'gratin-chou-fleur', repas: 'diner', nom: "Gratin de chou-fleur au jambon", min: 40,
    // Chou-fleur, cru ; Jambon blanc ; Sauce béchamel ; Emmental ; Pain complet
    ingredients: [['c20016', 300], ['c28900', 100], ['c11101', 100], ['c12115', 30], ['c7110', 60]],
    etapes: ["Préchauffe le four à 200 °C.", "Fais cuire le chou-fleur à l’eau bouillante, 10 minutes, puis égoutte-le.", "Mets-le dans un plat avec le jambon en morceaux, la béchamel et l’emmental.", "Fais gratiner 20 minutes et sers avec le pain."] },
  { id: 'tofu-riz', repas: 'diner', nom: "Tofu sauté, riz et brocoli", min: 20,
    // Tofu nature ; Riz blanc, cru ; Brocoli, cru ; Sauce soja ; Huile de colza
    ingredients: [['c20904', 160], ['c9100', 65], ['c20057', 200], ['c11104', 15], ['c17130', 8]],
    etapes: ["Fais cuire le riz.", "Fais cuire le brocoli à la vapeur ou à l’eau, 6 à 8 minutes.", "Coupe le tofu en dés et fais-le dorer dans l’huile, 8 minutes.", "Ajoute la sauce soja et le brocoli, puis sers avec le riz."] },
  { id: 'pates-poulet', repas: 'diner', nom: "Pâtes, poulet et épinards à la crème", min: 20,
    // Pâtes, crues ; Poulet, blanc, cru ; Épinards, crus ; Crème légère 15 % ; Parmesan (en morceau ou râpé)
    ingredients: [['c9810', 75], ['c36017', 140], ['c20059', 150], ['c19436', 40], ['c12120', 10]],
    etapes: ["Fais cuire les pâtes.", "Fais dorer le poulet en morceaux dans une poêle antiadhésive, 8 à 10 minutes : il ne doit plus être rose à l’intérieur.", "Ajoute les épinards, laisse-les tomber 2 minutes, puis la crème.", "Mélange avec les pâtes et ajoute le parmesan."] },
  { id: 'tartines-gratinees', repas: 'diner', nom: "Tartines gratinées tomate et mozzarella", min: 15,
    // Pain complet ; Mozzarella ; Tomate, crue ; Jambon blanc ; Salade verte ; Huile d’olive
    ingredients: [['c7110', 120], ['c19590', 80], ['c20276', 200], ['c28900', 80], ['c25604', 40], ['c17270', 5]],
    etapes: ["Préchauffe le four à 200 °C.", "Pose le jambon, la tomate en tranches et la mozzarella sur le pain.", "Fais gratiner 8 à 10 minutes.", "Sers avec la salade et l’huile."] }
];

export const RECETTE_PAR_ID = new Map(RECETTES.map((r) => [r.id, r]));
