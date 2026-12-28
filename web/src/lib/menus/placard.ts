import { tousLesAliments, trouverAliment } from "@/lib/aliments/catalogue";
import { sansAccents } from "@/lib/aliments/recherche";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { REPAS, totalJour } from "@/lib/calculs/repas";
import type { Aliment, DonneesMenus, RepasId } from "@/lib/types";
import { type Contexte, contexte, FIN_REPAS, ingredient, kcalLignes, PART_REPAS, PETITS_INGREDIENTS, type Quand, repasEntame, repasPrevu } from "./base";
import { recettePermise } from "./exclusions";
import { quantitesRecette } from "./quantites";
import { RECETTES } from "./recettes";
import { memeTypeDeRepas, type PlatPropose } from "./semaine";

// « Avec ce que j'ai » : des plats qui utilisent surtout ce qui est à la maison.

/** « Riz blanc, cru » et « Riz blanc, cuit » : le même aliment à la maison */
export function nomSansCuisson(nom: string): string {
  return nom.replace(/, (cru|crue|crus|crues|cuit|cuite|cuits|cuites)\b.*$/i, "");
}

export type AlimentPlacard = { id: string; nom: string; recette: boolean; mots: string };
export function alimentsPlacard(perso: Aliment[] = []): AlimentPlacard[] {
  const vus = new Map<string, AlimentPlacard>();
  const desRecettes = new Set(RECETTES.flatMap((r) => r.ingredients.map((i) => i[0])));
  tousLesAliments(perso).sort((a, b) => Number(desRecettes.has(b.id)) - Number(desRecettes.has(a.id))).forEach((a) => {
    const nom = nomSansCuisson(a.nom);
    if (!vus.has(nom)) vus.set(nom, { id: a.id, nom, recette: desRecettes.has(a.id), mots: sansAccents(`${a.nom} ${a.nomCiqual || ""}`) });
  });
  return [...vus.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Les kcal disponibles : ce qui reste du jour, moins les autres repas prévus, pas encore mangés */
function kcalPourRepas({ d, plan, quand }: Contexte, repasId: RepasId): { reste: number; voulu: number } {
  const reste = plan.cible - totalJour(d, quand.jour, "mange").kcal;
  const rang = REPAS.findIndex((r) => r.id === repasId);
  const autres = REPAS.filter((r, i) => i > rang || (i < rang && quand.heure < FIN_REPAS[r.id]))
    .reduce((t, r) => t + (repasEntame(d, quand.jour, r.id) ? 0 : kcalLignes(repasPrevu(d.menus, quand.jour, r.id)?.lignes ?? [])), 0);
  const normal = plan.cible * PART_REPAS[repasId];
  return { reste, voulu: Math.min(reste, Math.max(normal * 0.6, Math.min(normal * 1.3, reste - autres))) };
}

/** Le repas proposé d'abord : le prochain pas encore noté (null : tout est noté) */
export function repasAProposer(d: DonneesMenus, quand: Quand): RepasId | null {
  const libres = REPAS.filter((r) => !repasEntame(d, quand.jour, r.id));
  const prochain = libres.find((r) => quand.heure < FIN_REPAS[r.id] && !d.journal[quand.jour]?.[r.id]?.length);
  return (prochain || libres[libres.length - 1])?.id ?? null;
}

export type PlatPlacard = PlatPropose & { part: number; manque: string[]; note: string };
export function platsAvecPlacard(d: DonneesMenus, quand: Quand, repasId: RepasId): { reste: number; plats: PlatPlacard[] } {
  const c = contexte(d, quand);
  const m = d.menus;
  const maison = new Set(m.placard.flatMap((id) => { const a = trouverAliment(id, d.aliments); return a ? [nomSansCuisson(a.nom)] : []; }));
  const ai = (a: string) => maison.has(nomSansCuisson(ingredient(a).nom));
  const { reste, voulu } = kcalPourRepas(c, repasId);
  if (voulu <= 0) return { reste, plats: [] };
  const voisines = [-1, 0, 1].flatMap((i) => {
    const jour = ajouterJours(quand.jour, i);
    return Object.entries(m.semaines[lundiDe(jour)]?.[jour]?.repas ?? {}).filter(([id]) => i !== 0 || id !== repasId).map(([, x]) => x.r);
  });
  const plats = RECETTES.filter((r) => memeTypeDeRepas(r, repasId) && recettePermise(r, c.exclusions) && m.avis[r.id] !== -1 && !r.veille && !voisines.includes(r.id))
    .map((r) => {
      const ids = r.ingredients.map((i) => i[0]);
      const importants = ids.filter((a) => !PETITS_INGREDIENTS.includes(a));
      return { r, part: importants.filter(ai).length / importants.length, manque: ids.filter((a) => !ai(a)), lignes: quantitesRecette(c, r, voulu) };
    })
    .filter((p) => p.part > 0.5 && kcalLignes(p.lignes) <= reste + 10)
    .sort((a, b) => b.part - a.part || a.manque.length - b.manque.length || (m.avis[b.r.id] || 0) - (m.avis[a.r.id] || 0))
    .slice(0, 3)
    .map((p) => ({ ...p, note: p.manque.length ? `Il te manque : ${p.manque.map((a) => nomSansCuisson(ingredient(a).nom).toLowerCase()).join(", ")}` : "Tu as tout" }));
  return { reste, plats };
}
