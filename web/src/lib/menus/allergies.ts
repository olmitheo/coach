import { decouper, motsDuNom, motUtile } from "./mots";
import { RECETTES } from "./recettes";

// Les allergies. Règle de prudence, voulue et différente de l'ancienne appli :
// - un mot est reconnu seulement s'il est écrit dans la liste ci-dessous, avec tous ses ingrédients ;
// - un mot inconnu déclenche toujours l'alerte « non reconnue », même si le reste a été compris ;
// - on ne cherche jamais un mot dans le nom des aliments : « fruits rouges » n'est pas « haricots rouges ».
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

/** [les mots que l'on peut écrire, les ingrédients à retirer] */
const VOCABULAIRE: [string[], string[]][] = [
  // Les allergies les plus fréquentes, par famille entière
  [["gluten", "blé", "froment", "farine", "farine de blé", "farine de froment", "cœliaque", "maladie cœliaque", "seigle", "orge", "épeautre", "kamut", "pain", "pâtes", "semoule", "boulgour", "tortilla", "tortilla de blé"], GLUTEN],
  [["céréales"], [...GLUTEN, "c9100", "c9340"]],
  [["avoine", "flocons d’avoine"], ["c32140", MUESLI]],
  [["lactose", "lait", "laitier", "laitage", "produit laitier", "lait de vache", "lait de chèvre", "lait de brebis", "protéines de lait", "protéines de lait de vache", "caséine", "lactosérum", "PLV", "APLV",
    "fromage", "beurre", "crème", "yaourt", "skyr", "emmental", "parmesan", "mozzarella", "feta", "fromage blanc", "petit suisse", "béchamel"], LAIT],
  [["œuf", "blanc d’œuf", "jaune d’œuf"], OEUF],
  [["arachide", "cacahuète", "beurre de cacahuète"], ARACHIDE],
  [["fruits à coque", "coque", "noix", "amande", "noisette", "cajou", "noix de cajou", "pistache", "noix de pécan", "pécan", "noix du Brésil", "noix de macadamia", "macadamia"], FRUITS_COQUE],
  // Selon les personnes : noix et amandes, ou raisins et abricots secs. On retire tout.
  [["fruits secs", "fruits oléagineux", "oléagineux"], [...FRUITS_COQUE, ...ARACHIDE]],
  [["sésame", "graines de sésame"], [MUESLI, PAIN]],
  [["soja", "tofu", "sauce soja", "lait de soja"], SOJA],
  [["poisson", "poisson blanc", "saumon", "thon", "cabillaud"], POISSON],
  [["crustacé", "crevette", "crabe", "homard", "langoustine"], CRUSTACES],
  [["fruits de mer"], CRUSTACES],
  [["céleri"], [SAUCE_TOMATE]],
  [["légumineuse", "légumes secs"], LEGUMINEUSES],
  // Aucune recette n'en contient : reconnu, rien à retirer
  [["mollusque", "coquillage", "moule", "huître", "calamar", "poulpe", "moutarde", "lupin"], []],
  // Viandes et régimes
  [["porc", "charcuterie", "jambon"], [JAMBON]],
  [["bœuf"], ["c6250"]],
  [["poulet"], ["c36017", "c28963"]],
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
  [["riz"], ["c9100"]],
  [["quinoa"], ["c9340"]],
  [["chia", "graines de chia"], ["c15047"]],
  [["miel"], ["c31008", MUESLI]],
  [["olive", "huile d’olive"], ["c17270"]],
  [["colza", "huile de colza"], ["c17130"]],
];

// Autour du nom de l'aliment, ces mots ne changent rien : « allergie sévère aux œufs crus »
const SANS_EFFET = new Set(["severe", "grave", "forte", "legere", "alimentaire", "ne", "cru", "crue", "cuit", "cuite", "contenant", "base"]);

const PAR_MOTS = new Map<string, string[]>();
const enCle = (mots: string[]) => mots.join(" ");
// « fruit » et « produit » comptent dans « fruits rouges » et « produits laitiers »
const COMPTENT = new Set(["fruit", "produit", "sauf"]); // « lait sauf fromage » : une exception ne se devine pas
const motsAllergie = (texte: string) => motsDuNom(texte).filter((m) => (motUtile(m) || COMPTENT.has(m)) && !SANS_EFFET.has(m));
VOCABULAIRE.forEach(([ecrits, ids]) => ecrits.forEach((e) => {
  const cle = enCle(motsAllergie(e));
  PAR_MOTS.set(cle, [...(PAR_MOTS.get(cle) ?? []), ...ids]);
}));
const PLUS_LONGUE = Math.max(...[...PAR_MOTS.keys()].map((c) => c.split(" ").length));

export type Allergies = {
  /** Les aliments à retirer des menus */
  ids: Set<string>;
  /** Ce qui n'a pas été reconnu avec certitude : l'alerte doit être montrée */
  inconnues: string[];
};

export function lireAllergies(texte: string | undefined): Allergies {
  const ids = new Set<string>();
  const inconnues: string[] = [];
  decouper(texte).forEach((morceau) => {
    const mots = motsAllergie(morceau);
    let tout = mots.length > 0;
    for (let i = 0; i < mots.length;) {
      // La plus longue expression connue d'abord : « lait de coco » avant « lait »
      let n = Math.min(PLUS_LONGUE, mots.length - i);
      while (n > 0 && !PAR_MOTS.has(enCle(mots.slice(i, i + n)))) n -= 1;
      if (n) PAR_MOTS.get(enCle(mots.slice(i, i + n)))?.forEach((id) => ids.add(id));
      else tout = false;
      i += Math.max(1, n);
    }
    if (!tout) inconnues.push(morceau.trim());
  });
  return { ids, inconnues };
}

/** À montrer partout où l'on choisit un plat */
export function texteAlerteAllergies({ inconnues: a }: Pick<Allergies, "inconnues">): string | null {
  if (!a.length) return null;
  const s = a.length > 1 ? "s" : "";
  return `Allergie${s} non reconnue${s} : ${a.join(", ")}. Les menus n’en tiennent pas compte : vérifie chaque ingrédient avant de manger.`;
}

/** Les ingrédients des recettes qu'aucun mot ne retire (pour les tests : doit rester vide) */
export function ingredientsSansMot(): string[] {
  const connus = new Set([...PAR_MOTS.values()].flat());
  return [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))].filter((id) => !connus.has(id));
}
export const EXPRESSIONS_ALLERGIES = VOCABULAIRE.map(([ecrits, ids]) => ({ ecrits, ids }));
