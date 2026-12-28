import { creerLecteur, type Vocabulaire } from "./mots";
import { RECETTES } from "./recettes";

// Les allergies : on retire large, et dans le doute on alerte (règle de prudence de creerLecteur, mots.ts).
// Une recette ajoutée demande de vérifier cette liste : un test échoue pour tout ingrédient absent.

const MUESLI = "c32004", PAIN = "c7110", SAUCE_TOMATE = "c11207", SAUCE_SOJA = "c11104", BECHAMEL = "c11101", CACAHUETE = "c15202", AMANDES = "c15000";
const JAMBON = "c28900", COCO = "c18041";

const GLUTEN = ["c32140", MUESLI, PAIN, "c9810", "c7815", "c9690", SAUCE_SOJA, "c9610", BECHAMEL];
const LAIT = ["c19041", "c19724", "c16400", "c19593", "c19646", "c12120", "c19860", "c12115", "c12066", "c19644", "c19664", BECHAMEL, "c19436", "c19590"];
const OEUF = ["c22000"];
const ARACHIDE = [CACAHUETE, MUESLI];
const FRUITS_COQUE = [AMANDES, MUESLI];
const SOJA = [SAUCE_SOJA, "c20904"];
const POISSON = ["c26039", "c26036", "c26043"];
const CRUSTACES = ["c10021"];
const VOLAILLE = ["c36017", "c28963", "c36304"];
const VIANDE = [...VOLAILLE, "c6250", JAMBON];
const ANIMAL = [...VIANDE, ...POISSON, ...CRUSTACES];
const LEGUMINEUSES = ["c20532", "c20524", "c20359", "c20037", "c20061", CACAHUETE, MUESLI, ...SOJA];
// Le muesli contient des fruits qui changent d'une marque à l'autre
const FRUITS_ROUGES = ["c13015", "c13028", MUESLI];

export const VOCABULAIRE_ALLERGIES: Vocabulaire = [
  // Les allergies les plus fréquentes, par famille entière
  [["gluten", "blé", "froment", "farine", "farine de blé", "farine de froment", "cœliaque", "maladie cœliaque", "seigle", "orge", "épeautre", "kamut", "pain", "pain complet", "pâtes", "semoule", "boulgour", "tortilla", "tortilla de blé"], GLUTEN],
  [["céréales"], [...GLUTEN, "c9100", "c9340"]],
  [["avoine", "flocons d’avoine"], ["c32140", MUESLI]],
  [["muesli"], [MUESLI]],
  [["sauce tomate"], [SAUCE_TOMATE]],
  [["lactose", "lait", "laitier", "laitage", "produit laitier", "lait de vache", "lait de chèvre", "lait de brebis", "protéines de lait", "protéines de lait de vache", "caséine", "lactosérum", "PLV", "APLV",
    "fromage", "beurre", "crème", "yaourt", "skyr", "emmental", "parmesan", "mozzarella", "feta", "fromage blanc", "petit suisse", "béchamel", "sauce béchamel", "lait demi-écrémé", "beurre doux", "yaourt nature", "yaourt à la grecque", "petit suisse nature", "spécialité laitière", "spécialité laitière riche en protéines"], LAIT],
  [["œuf", "blanc d’œuf", "jaune d’œuf"], OEUF],
  [["arachide", "cacahuète", "beurre de cacahuète"], ARACHIDE],
  [["fruits à coque", "coque", "noix", "amande", "noisette", "cajou", "noix de cajou", "pistache", "noix de pécan", "pécan", "noix du Brésil", "noix de macadamia", "macadamia"], FRUITS_COQUE],
  // Selon les personnes : noix et amandes, ou raisins et abricots secs. On retire tout.
  [["fruits secs", "fruits oléagineux", "oléagineux"], [...FRUITS_COQUE, ...ARACHIDE]],
  [["sésame", "graines de sésame"], [MUESLI, PAIN]],
  [["soja", "tofu", "tofu nature", "sauce soja", "lait de soja"], SOJA],
  [["poisson", "poisson blanc", "saumon", "thon", "thon au naturel", "cabillaud"], POISSON],
  [["crustacé", "crevette", "crabe", "homard", "langoustine"], CRUSTACES],
  [["fruits de mer"], CRUSTACES],
  [["céleri"], [SAUCE_TOMATE]],
  [["légumineuse", "légumes secs"], LEGUMINEUSES],
  // Aucune recette n'en contient : reconnu, rien à retirer
  [["mollusque", "coquillage", "moule", "huître", "calamar", "poulpe", "moutarde", "lupin"], []],
  // Viandes et régimes
  [["porc", "charcuterie", "jambon", "jambon blanc"], [JAMBON]],
  [["bœuf", "bœuf haché"], ["c6250"]],
  [["poulet", "blanc de poulet", "blanc de poulet en tranches"], ["c36017", "c28963"]],
  [["volaille", "dinde"], VOLAILLE],
  [["viande"], VIANDE],
  [["végétarien", "végétarienne"], ANIMAL],
  [["vegan", "végétalien", "végétalienne"], [...ANIMAL, ...LAIT, ...OEUF, "c31008", MUESLI]],
  // Fruits
  [["fruits rouges", "baies"], FRUITS_ROUGES],
  [["framboise"], ["c13015", MUESLI]],
  [["myrtille"], ["c13028", MUESLI]],
  [["fraise"], [MUESLI]],
  [["banane"], ["c13005", MUESLI]],
  [["pomme"], ["c13039", MUESLI]],
  [["kiwi"], ["c13021"]],
  [["orange"], ["c13034", MUESLI]],
  [["citron"], ["c13009"]],
  [["agrume"], ["c13034", "c13009", MUESLI]],
  [["avocat"], ["c13004"]],
  [["coco", "noix de coco", "lait de coco"], [COCO, MUESLI]],
  // Légumes et féculents. La sauce tomate contient plusieurs légumes.
  [["tomate", "tomate cerise"], ["c20172", SAUCE_TOMATE, "c20276"]],
  [["oignon"], ["c20034", SAUCE_TOMATE]],
  [["ail"], [SAUCE_TOMATE]],
  [["carotte"], ["c20009", SAUCE_TOMATE]],
  [["poivron", "poivron rouge"], ["c20087", SAUCE_TOMATE]],
  [["courgette"], ["c20020", SAUCE_TOMATE]],
  [["brocoli"], ["c20057"]],
  [["chou-fleur"], ["c20016"]],
  [["concombre"], ["c20019"]],
  [["épinard"], ["c20059"]],
  [["salade", "salade verte"], ["c25604"]],
  [["pomme de terre", "patate"], ["c4008"]],
  [["lentille"], ["c20359"]],
  [["pois"], ["c20532", "c20037"]],
  [["petits pois"], ["c20037"]],
  [["pois chiche"], ["c20532"]],
  [["haricot"], ["c20061", "c20524"]],
  [["haricot vert"], ["c20061"]],
  [["haricot rouge"], ["c20524"]],
  [["riz", "riz blanc"], ["c9100"]],
  [["quinoa"], ["c9340"]],
  [["chia", "graines de chia"], ["c15047"]],
  [["miel"], ["c31008", MUESLI]],
  [["olive", "huile d’olive"], ["c17270"]],
  [["colza", "huile de colza"], ["c17130"]],
];

const lire = creerLecteur(VOCABULAIRE_ALLERGIES);

/** ids : à retirer des menus ; inconnues : pas reconnues avec certitude, l'alerte doit être montrée */
export function lireAllergies(texte: string | undefined): { ids: Set<string>; inconnues: string[] } {
  const { ids, inconnus } = lire(texte);
  return { ids, inconnues: inconnus };
}

/** À montrer partout où l'on choisit un plat */
export function texteAlerteAllergies({ inconnues: a }: { inconnues: string[] }): string | null {
  if (!a.length) return null;
  const s = a.length > 1 ? "s" : "";
  return `Allergie${s} non reconnue${s} : ${a.join(", ")}. Les menus n’en tiennent pas compte : vérifie chaque ingrédient avant de manger.`;
}

/** Les ingrédients des recettes qu'aucun mot ne retire (pour les tests : doit rester vide) */
export function ingredientsSansMot(): string[] {
  const connus = new Set(VOCABULAIRE_ALLERGIES.flatMap(([, ids]) => ids));
  return [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))].filter((id) => !connus.has(id));
}
