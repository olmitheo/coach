import { trouverAliment } from "@/lib/aliments/catalogue";
import type { Aliment, Journal, LigneRepas, RepasId } from "@/lib/types";

export const REPAS: { id: RepasId; nom: string }[] = [
  { id: "petitdej", nom: "Petit-déjeuner" },
  { id: "dejeuner", nom: "Déjeuner" },
  { id: "collation", nom: "Collation" },
  { id: "diner", nom: "Dîner" },
];

export type Nutriments = { kcal: number; p: number; g: number; l: number };
export type Champ = "mange" | "prevu";

/** Ce qu'apportent X grammes d'un aliment */
export function nutriments(aliment: Aliment, grammes: number | null | undefined): Nutriments {
  const f = (grammes || 0) / 100;
  return { kcal: aliment.kcal * f, p: aliment.p * f, g: aliment.g * f, l: aliment.l * f };
}

/** Total d'une liste, pour le « prévu » ou le « mangé ». Un aliment introuvable compte pour zéro. */
export function totalAliments(liste: LigneRepas[], champ: Champ, perso: Aliment[] = []): Nutriments {
  const total = { kcal: 0, p: 0, g: 0, l: 0 };
  liste.forEach((ligne) => {
    const aliment = trouverAliment(ligne.alimentId, perso);
    if (!aliment) return;
    const n = nutriments(aliment, ligne[champ]);
    total.kcal += n.kcal;
    total.p += n.p;
    total.g += n.g;
    total.l += n.l;
  });
  return total;
}

type Repas = { journal: Journal; aliments: Aliment[] };

export function totalJour(d: Repas, cle: string, champ: Champ): Nutriments {
  const jour = d.journal[cle] || {};
  return totalAliments(REPAS.flatMap((r) => jour[r.id] || []), champ, d.aliments);
}

/** Un jour compte dans les moyennes s'il a au moins 2 repas avec quelque chose de mangé */
export function jourBienNote(d: Repas, cle: string): boolean {
  const jour = d.journal[cle] || {};
  return REPAS.filter((r) => totalAliments(jour[r.id] || [], "mange", d.aliments).kcal > 0).length >= 2;
}
