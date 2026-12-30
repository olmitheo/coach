import { cleCourse, jourMenu } from "@/lib/calculs/ranger-menus";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { DonneesMenus, JourMenu, LigneJournal, Menus, ModeMenus, RepasId, RepasPrevu } from "@/lib/types";
import { idLignePrevue, type Quand, repasPrevu } from "./base";
import type { PropositionMenu } from "./bilan";
import { lignesDuRepas, noterLignePrevue, recalculerMenus } from "./semaine";

// Ce qu'il faut enregistrer quand un menu change ou qu'un repas prévu est mangé.

/** Une ligne à l'écran. notee : elle est dans le journal ; sinon, elle est seulement prévue. */
export type LigneAffichee = LigneJournal & { notee: boolean };

/** Celles du menu d'abord, dans l'ordre de la recette, puis les ajouts */
export function lignesAffichees(d: DonneesMenus, jour: string, repas: RepasId): LigneAffichee[] {
  const notees = new Set((d.journal[jour]?.[repas] ?? []).map((l) => l.id));
  return (lignesDuRepas(d, jour, repas) as LigneJournal[]).map((l, i) => ({ ...l, ordre: l.ordre ?? i, notee: notees.has(l.id) }));
}

const memeJour = (a: JourMenu | undefined, b: JourMenu) => JSON.stringify(a) === JSON.stringify(b);
const joursAVenir = (menus: Menus, aujourdhui: string) =>
  Object.values(menus.semaines).flatMap((s) => Object.entries(s)).filter(([jour]) => jour >= aujourdhui).sort(([a], [b]) => (a < b ? -1 : 1));

/**
 * L'appli a préparé ou ajusté des jours toute seule.
 * - Un jour nouveau : « creer », qui ne remplace jamais celui d'un autre appareil.
 * - Un jour ajusté : daté juste après la version de départ. Un choix fait ailleurs entre-temps reste donc le plus récent.
 */
export function demandesAuto(avant: Menus, apres: Menus, versions: Record<string, string>, aujourdhui: string): DemandeHorsLigne[] {
  return joursAVenir(apres, aujourdhui).flatMap(([cle, valeur]): DemandeHorsLigne[] => {
    const ancien = jourMenu(avant, cle);
    if (!ancien) return [{ table: "menus_jours", action: "creer", cle, valeur }];
    if (memeJour(ancien, valeur)) return [];
    const version = Date.parse(versions[cle] ?? "") || 0;
    return [{ table: "menus_jours", action: "ajuster", cle, valeur, quand: new Date(version + 1).toISOString() }];
  });
}

/** Les jours à venir que l'utilisateur vient de faire changer */
const joursChanges = (avant: Menus, apres: Menus, aujourdhui: string): DemandeHorsLigne[] =>
  joursAVenir(apres, aujourdhui).filter(([cle, j]) => !memeJour(jourMenu(avant, cle), j))
    .map(([cle, valeur]) => ({ table: "menus_jours", action: "poser", cle, valeur }));

/** Un nouveau style, choisi par l'utilisateur : les jours refaits remplacent les anciens */
export function demandesStyle(avant: Menus, apres: Menus, mode: ModeMenus, aujourdhui: string): DemandeHorsLigne[] {
  return [
    { table: "profils", action: "poser", cle: "styleMenus", valeur: mode },
    ...joursChanges(avant, apres, aujourdhui),
  ];
}

/** Un plat choisi à la main, ou plus rien de prévu (null). Avec « Pas de menus », il vaut pour ce jour seulement. */
export function demandePlat(menus: Menus, jour: string, repas: RepasId, plat: RepasPrevu | null, cible: number): DemandeHorsLigne {
  const j = jourMenu(menus, jour) ?? { cible, repas: {} };
  const autres = Object.fromEntries(Object.entries(j.repas).filter(([r]) => r !== repas));
  return { table: "menus_jours", action: "poser", cle: jour, valeur: { ...j, repas: plat ? { ...autres, [repas]: menus.mode === "sans" ? { ...plat, seul: true } : plat } : autres } };
}

function noter(menus: Menus, jour: string, repas: RepasId, aliment: string, mange: number): DemandeHorsLigne[] {
  const n = noterLignePrevue(menus, jour, repas, aliment, mange);
  if (!n) return [];
  const ordre = repasPrevu(menus, jour, repas)?.lignes.findIndex((l) => l.a === aliment) ?? 0;
  return [{
    table: "lignes_repas", action: "poser", cle: idLignePrevue(jour, repas, aliment),
    valeur: { jour, repas, ordre, aliment_id: aliment, mange, prevu: n.ligne.prevu ?? null, portion: null },
  }];
}
/** La recette a été mangée ce jour-là : elle compte ensuite parmi les plats connus */
function mangee(menus: Menus, jour: string, repas: RepasId): DemandeHorsLigne[] {
  const r = repasPrevu(menus, jour, repas)?.r;
  return r && !(menus.mange[r] >= jour) ? [{ table: "menus_recettes", action: "poser", cle: r, valeur: { mange: jour } }] : [];
}

/** La quantité tapée pour une ligne du menu ou du journal. null : effacée. */
export function demandesQuantite(menus: Menus, jour: string, repas: RepasId, l: LigneAffichee, mange: number | null): DemandeHorsLigne[] {
  const duMenu = repasPrevu(menus, jour, repas)?.lignes.some((x) => idLignePrevue(jour, repas, x.a) === l.id);
  if (!l.notee) return mange === null ? [] : [...noter(menus, jour, repas, l.alimentId, mange), ...mangee(menus, jour, repas)];
  if (duMenu && mange === null) return [{ table: "lignes_repas", action: "supprimer", cle: l.id }]; // redevient seulement « prévu »
  return [{
    table: "lignes_repas", action: "corriger", cle: l.id,
    valeur: { jour, repas, ordre: l.ordre, aliment_id: l.alimentId, mange, prevu: l.prevu, portion: null },
  }];
}

/** « Mangé comme prévu » : tout ce qui n'est pas encore noté, avec la quantité prévue */
export function demandesCommePrevu(d: DonneesMenus, jour: string, repas: RepasId): DemandeHorsLigne[] {
  const reste = lignesAffichees(d, jour, repas).filter((l) => !l.notee);
  return reste.length ? [...reste.flatMap((l) => noter(d.menus, jour, repas, l.alimentId, l.prevu ?? 0)), ...mangee(d.menus, jour, repas)] : [];
}

/** Retirer un aliment. S'il est au menu, il quitte aussi le plat prévu, donc les courses. */
export function demandesRetirer(menus: Menus, jour: string, repas: RepasId, l: LigneAffichee): DemandeHorsLigne[] {
  const demandes: DemandeHorsLigne[] = l.notee ? [{ table: "lignes_repas", action: "supprimer", cle: l.id }] : [];
  const { lignes, ...plat } = repasPrevu(menus, jour, repas) ?? { r: "", lignes: [] };
  const enleve = lignes.find((x) => idLignePrevue(jour, repas, x.a) === l.id);
  if (!enleve) return demandes;
  const reste = lignes.filter((x) => x !== enleve);
  return [...demandes, demandePlat(menus, jour, repas, reste.length ? { ...plat, lignes: reste, sans: [...(plat.sans ?? []), enleve.a] } : null, 0)];
}
/** « Annuler » : la ligne, et le jour tel qu'il était */
export function demandesRemettre(jour: string, repas: RepasId, l: LigneAffichee, avant: JourMenu | undefined): DemandeHorsLigne[] {
  return [
    ...(l.notee ? [{
      table: "lignes_repas" as const, action: "poser" as const, cle: l.id,
      valeur: { jour, repas, ordre: l.ordre, aliment_id: l.alimentId, mange: l.mange, prevu: l.prevu, portion: l.portion ?? null },
    }] : []),
    ...(avant ? [{ table: "menus_jours" as const, action: "poser" as const, cle: jour, valeur: avant }] : []),
  ];
}

/** 👍 ou 👎. Le même une deuxième fois : plus d'avis. */
export function demandeAvis(menus: Menus, recette: string, avis: 1 | -1): DemandeHorsLigne {
  return { table: "menus_recettes", action: "poser", cle: recette, valeur: { avis: menus.avis[recette] === avis ? 0 : avis } };
}

/** Un article de la liste de courses. 0 gramme : décoché. */
export const demandeCourse = (lundi: string, aliment: string, grammes: number): DemandeHorsLigne =>
  ({ table: "courses", action: "poser", cle: cleCourse(lundi, aliment), valeur: { grammes } });

/** Un aliment à la maison, ou plus */
export const demandeMaison = (aliment: string, maison: boolean): DemandeHorsLigne =>
  ({ table: "menus_aliments", action: "poser", cle: aliment, valeur: { maison } });

/** La réponse du dimanche. Non : la quantité reste, et la question ne revient pas pour les mêmes repas. */
export function demandesAjuster(d: DonneesMenus, quand: Quand, x: PropositionMenu, oui: boolean): DemandeHorsLigne[] {
  const f = Math.round((oui ? x.f : x.ancien) * 100) / 100;
  const demande: DemandeHorsLigne = { table: "menus_aliments", action: "poser", cle: x.a, valeur: { facteur: f, jour: quand.jour } };
  if (!oui) return [demande];
  const menus = { ...d.menus, ajust: { ...d.menus.ajust, [x.a]: { f, date: quand.jour } } };
  return [demande, ...joursChanges(menus, recalculerMenus({ ...d, menus }, quand), quand.jour)];
}
