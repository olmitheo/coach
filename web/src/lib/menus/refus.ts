import type { Aliment } from "@/lib/types";
import { VOCABULAIRE_ALLERGIES } from "./allergies";
import { creerLecteur, type LectureAliments, motsDuNom, type Vocabulaire } from "./mots";

// Les aliments refusés (« je n'aime pas ») : la même reconnaissance prudente que les allergies.
// Mais c'est une question de goût : on retire l'aliment lui-même, pas tout ce qui peut en contenir des traces.
// Ne pas aimer le pain ne retire pas les pâtes ; ne pas aimer la banane ne retire pas le muesli.

const GOUTS: Vocabulaire = [
  [["pain", "pain complet"], ["c7110"]],
  [["pâtes"], ["c9810"]],
  [["semoule"], ["c9610"]],
  [["boulgour"], ["c9690"]],
  [["tortilla", "tortilla de blé"], ["c7815"]],
  [["avoine", "flocons d’avoine"], ["c32140"]],
  [["muesli"], ["c32004"]],
  [["fromage"], ["c12120", "c12115", "c12066", "c19590", "c19646", "c19644", "c19664"]],
  [["fromage blanc"], ["c19646", "c19644"]],
  [["petit suisse", "petit suisse nature"], ["c19664"]],
  [["parmesan"], ["c12120"]],
  [["emmental"], ["c12115"]],
  [["feta"], ["c12066"]],
  [["mozzarella"], ["c19590"]],
  [["beurre", "beurre doux"], ["c16400"]],
  [["crème"], ["c19436"]],
  [["yaourt"], ["c19593", "c19860"]],
  [["yaourt nature"], ["c19593"]],
  [["yaourt à la grecque"], ["c19860"]],
  [["lait demi-écrémé"], ["c19041"]],
  [["skyr", "spécialité laitière riche en protéines"], ["c19724"]],
  [["béchamel", "sauce béchamel"], ["c11101"]],
  [["beurre de cacahuète"], ["c15202"]],
  [["tofu", "tofu nature"], ["c20904"]],
  [["sauce soja"], ["c11104"]],
  [["saumon"], ["c26036"]],
  [["thon", "thon au naturel"], ["c26039"]],
  [["cabillaud", "poisson blanc"], ["c26043"]],
  [["dinde"], ["c36304"]],
  [["fruits rouges", "baies"], ["c13015", "c13028"]],
  [["framboise"], ["c13015"]],
  [["myrtille"], ["c13028"]],
  [["banane"], ["c13005"]],
  [["pomme"], ["c13039"]],
  [["orange"], ["c13034"]],
  [["agrume"], ["c13034", "c13009"]],
  [["coco", "noix de coco", "lait de coco"], ["c18041"]],
  [["miel"], ["c31008"]],
  [["sauce tomate"], ["c11207"]],
  [["tomate cerise"], ["c20172"]],
  [["oignon"], ["c20034"]],
  [["carotte"], ["c20009"]],
  [["poivron", "poivron rouge"], ["c20087"]],
  [["courgette"], ["c20020"]],
  // Souvent refusés, et dans aucune recette : reconnus, rien à retirer
  [["fraise", "champignon", "chocolat", "maïs", "aubergine", "betterave", "asperge", "artichaut", "chou", "choux de Bruxelles", "endive", "fenouil", "navet", "poireau", "radis", "olive", "olives noires", "olives vertes",
    "mangue", "ananas", "melon", "pastèque", "pêche", "poire", "abricot", "cerise", "raisin", "prune", "figue", "veau", "agneau", "canard", "lapin", "foie", "sardine", "maquereau", "truite", "anchois", "surimi", "camembert", "roquefort", "chèvre", "mayonnaise", "ketchup"], []],
];
const cle = (texte: string) => motsDuNom(texte).join(" ");
const REMPLACES = new Set(GOUTS.flatMap(([ecrits]) => ecrits.map(cle)));

/** Les goûts d'abord ; pour le reste (viande, œufs, légumineuses…), les mots des allergies */
export const VOCABULAIRE_REFUS: Vocabulaire = [
  ...GOUTS,
  ...VOCABULAIRE_ALLERGIES.map(([ecrits, ids]): [string[], string[]] => [ecrits.filter((e) => !REMPLACES.has(cle(e))), ids]),
];
const lire = creerLecteur(VOCABULAIRE_REFUS);

export function lireRefus(texte: string | undefined, perso: Aliment[] = []): LectureAliments {
  const { ids, inconnus } = lire(texte);
  // Le nom exact d'un aliment créé par l'utilisateur est compris : il n'est dans aucune recette
  const noms = new Set(perso.map((a) => cle(a.nom)));
  return { ids, inconnus: inconnus.filter((m) => !noms.has(cle(m))) };
}
