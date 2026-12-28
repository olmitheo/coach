import type { Aliment, Recent } from "@/lib/types";
import { enGrammes, portionsPour, texteQuantite, texteUnite, type Portion } from "./catalogue";

const RECENTS_MAX = 12;

/** Une quantité prête à noter. unite : la clé d'une unité, ou « g ». */
export type QuantitePrete = { grammes: number; texte: string; portion: string | null; unite: string; nombre: number };

/** La dernière quantité notée pour cet aliment, si son unité existe encore */
export function derniereQuantite(a: Aliment, recents: Recent[], unites: Portion[]): { unite: string; nombre: number } | null {
  const dernier = recents.find((r) => r.alimentId === a.id);
  if (!dernier?.nombre) return null;
  const cle = typeof dernier.unite === "number" ? (dernier.unite < 0 ? "g" : unites[dernier.unite]?.cle) : dernier.unite;
  return cle && (cle === "g" || unites.some((u) => u.cle === cle)) ? { unite: cle, nombre: dernier.nombre } : null;
}

/** Ce que « + 1 dose » ajoute : la dernière quantité, sinon une unité. null si on ne sait pas. */
export function quantiteRapide(a: Aliment, recents: Recent[], poidsUnites: Record<string, number>): QuantitePrete | null {
  const unites = portionsPour(a, poidsUnites);
  const derniere = derniereQuantite(a, recents, unites);
  if (derniere?.unite === "g") {
    const grammes = enGrammes(derniere.nombre, a.boisson);
    return { grammes, texte: texteQuantite(a, grammes), portion: null, unite: "g", nombre: derniere.nombre };
  }
  const u = unites.find((x) => x.cle === derniere?.unite) ?? unites[0];
  if (!u) return null;
  const nombre = derniere?.nombre ?? 1;
  const texte = texteUnite(nombre, u);
  return { grammes: Math.round(nombre * u.g * 10) / 10, texte, portion: texte, unite: u.cle, nombre };
}

/** Le dernier utilisé passe devant, sans doublon */
export const avecRecent = (recents: Recent[], r: Recent): Recent[] =>
  [r, ...recents.filter((x) => x.alimentId !== r.alimentId)].slice(0, RECENTS_MAX);
