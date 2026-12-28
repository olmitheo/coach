import { sansAccents } from "@/lib/aliments/recherche";

/** Les mots d'un texte, sans accents ni pluriel : « Œufs crus » donne ['oeuf', 'cru'] */
export function motsDuNom(texte: string): string[] {
  return sansAccents(String(texte)).split(/[^a-z0-9]+/).filter((m) => m.length > 1).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m));
}

const MOTS_IGNORES = new Set(["pas", "de", "du", "des", "le", "la", "les", "un", "une", "je", "aime", "mange", "allergie", "allergique", "intolerance", "intolerant", "intolerante", "aux", "au", "fruit", "tout", "tous", "toute", "sauf", "produit", "et", "ni", "sans", "en", "ma", "mon", "mes", "refuse", "deteste"]);
const RIEN = new Set(["aucun", "aucune", "rien", "non", "neant"]);

export const motUtile = (m: string) => !MOTS_IGNORES.has(m);
/** « aucune », « rien », « aucune allergie » */
export function neDitRien(texte: string): boolean {
  const mots = motsDuNom(texte).filter(motUtile);
  return !texte.trim() || (mots.length > 0 && mots.every((m) => RIEN.has(m)));
}
/** « lait, noix et soja » donne trois morceaux */
export function decouper(texte: string | undefined): string[] {
  return String(texte || "").split(/[,;.\n/]| et | ou /i).filter((m) => !neDitRien(m));
}

// ----- Reconnaître des aliments écrits librement : allergies et refus -----

/** [les mots que l'on peut écrire, les ingrédients à retirer] */
export type Vocabulaire = [string[], string[]][];
export type LectureAliments = {
  /** Les aliments à retirer des menus */
  ids: Set<string>;
  /** Ce qui n'a pas été reconnu avec certitude : à montrer */
  inconnus: string[];
};

// Autour du nom de l'aliment, ces mots ne changent rien : « allergie sévère aux œufs crus »
const SANS_EFFET = new Set(["severe", "grave", "forte", "legere", "alimentaire", "ne", "cru", "crue", "cuit", "cuite", "contenant", "base"]);
// « fruit » et « produit » comptent dans « fruits rouges » ; « lait sauf fromage » : une exception ne se devine pas
const COMPTENT = new Set(["fruit", "produit", "sauf"]);
const enCle = (texte: string) => motsDuNom(texte).filter((m) => (motUtile(m) || COMPTENT.has(m)) && !SANS_EFFET.has(m));

/**
 * Règle de prudence, voulue et différente de l'ancienne appli :
 * - une expression est reconnue seulement si elle est écrite en entier dans le vocabulaire ;
 * - un mot inconnu est toujours signalé, même si le reste a été compris ;
 * - on ne cherche jamais un mot dans le nom des aliments : « fruits rouges » n'est pas « haricots rouges ».
 */
export function creerLecteur(vocabulaire: Vocabulaire): (texte: string | undefined) => LectureAliments {
  const parMots = new Map<string, string[]>();
  vocabulaire.forEach(([ecrits, ids]) => ecrits.forEach((e) => {
    const cle = enCle(e).join(" ");
    parMots.set(cle, [...(parMots.get(cle) ?? []), ...ids]);
  }));
  const plusLongue = Math.max(...[...parMots.keys()].map((c) => c.split(" ").length));
  return (texte) => {
    const ids = new Set<string>();
    const inconnus: string[] = [];
    decouper(texte).forEach((morceau) => {
      const mots = enCle(morceau);
      let tout = mots.length > 0;
      for (let i = 0; i < mots.length;) {
        // La plus longue expression connue d'abord : « lait de coco » avant « lait »
        let n = Math.min(plusLongue, mots.length - i);
        while (n > 0 && !parMots.has(mots.slice(i, i + n).join(" "))) n -= 1;
        if (n) parMots.get(mots.slice(i, i + n).join(" "))?.forEach((id) => ids.add(id));
        else tout = false;
        i += Math.max(1, n);
      }
      if (!tout) inconnus.push(morceau.trim());
    });
    return { ids, inconnus };
  };
}
