import { ajouterJours, jourSemaine, lundiDe, suiteDeJours } from "@/lib/calculs/dates";
import { nutriments, REPAS } from "@/lib/calculs/repas";
import type { DonneesMenus, JourMenu, LigneMenu, LigneRepas, Menus, ModeMenus, RepasId } from "@/lib/types";
import { type Contexte, contexte, FIN_REPAS, idLignePrevue, ingredient, kcalLignes, PART_REPAS, type Quand, repasEntame, repasPrevu } from "./base";
import { recettePermise } from "./exclusions";
import { ajusterJour, quantitesRecette } from "./quantites";
import { type Recette, RECETTE_PAR_ID, RECETTES } from "./recettes";

// Le choix des plats de la semaine, avec des règles, sans IA.
// Le menu reste à part du journal : une ligne n'entre dans le journal que quand on note ce qu'on a mangé.

type AvecMenus = Exclude<ModeMenus, "sans">;
type ParRepas = Record<RepasId, number>;
// Combien de plats différents par semaine, et combien de nouveautés parmi eux
const PLATS_DIFFERENTS: Record<AvecMenus, ParRepas> = {
  routine: { petitdej: 2, dejeuner: 2, collation: 2, diner: 3 },
  mixte: { petitdej: 2, dejeuner: 3, collation: 2, diner: 7 },
  variete: { petitdej: 4, dejeuner: 6, collation: 4, diner: 7 },
};
const NOUVEAUTES: Record<AvecMenus, ParRepas> = {
  routine: { petitdej: 1, dejeuner: 1, collation: 0, diner: 1 },
  mixte: { petitdej: 1, dejeuner: 1, collation: 0, diner: 4 },
  variete: { petitdej: 1, dejeuner: 2, collation: 1, diner: 3 },
};
const VITE_FAIT: ParRepas = { petitdej: 5, dejeuner: 20, collation: 5, diner: 20 }; // minutes

function recetteConnue(m: Menus, r: Recette): boolean {
  return !!m.mange[r.id] || m.avis[r.id] === 1;
}
/** Un repas de midi peut servir le soir, et inversement */
export function memeTypeDeRepas(r: Recette, repasId: RepasId): boolean {
  const plat: RepasId[] = ["dejeuner", "diner"];
  return r.repas === repasId || (plat.includes(r.repas) && plat.includes(repasId));
}
function recettesDuJour(m: Menus, cle: string): string[] {
  return Object.values(m.semaines[lundiDe(cle)]?.[cle]?.repas ?? {}).map((x) => x.r);
}

function noteRecette({ d, plan, quand }: Contexte, r: Recette, { semaineAvant = [] as string[], fixe = false } = {}): number {
  const n = r.ingredients.reduce((t, [a, g]) => {
    const x = nutriments(ingredient(a), g);
    return { kcal: t.kcal + x.kcal, p: t.p + x.p };
  }, { kcal: 0, p: 0 });
  const proteines = (n.p * 400) / n.kcal - (plan.proteines * 400) / plan.cible; // en % des kcal, par rapport à l'objectif
  let note = quand.hasard() * 2 + (d.menus.avis[r.id] || 0) * 3 + Math.max(-1.5, Math.min(1.5, proteines / 8));
  if (semaineAvant.includes(r.id)) note += fixe ? 3 : -2; // les repas fixes reviennent, les autres changent
  return note;
}

/** Les plats de la semaine pour un repas : connus d'abord, puis quelques nouveautés */
function choisirPlats(c: Contexte, mode: AvecMenus, repasId: RepasId, pris: Set<string>, semaineAvant: string[]): Recette[] {
  const m = c.d.menus;
  const nombre = PLATS_DIFFERENTS[mode][repasId];
  const fixe = mode === "routine" || (mode === "mixte" && repasId !== "diner");
  const permises = RECETTES.filter((r) => recettePermise(r, c.exclusions) && !pris.has(r.id));
  let liste = permises.filter((r) => r.repas === repasId && m.avis[r.id] !== -1);
  if (liste.length < nombre) liste = liste.concat(permises.filter((r) => r.repas !== repasId && memeTypeDeRepas(r, repasId) && m.avis[r.id] !== -1).slice(0, nombre - liste.length));
  if (!liste.length) liste = permises.filter((r) => r.repas === repasId); // rien d'aimé : mieux que rien
  const notes = new Map(liste.map((r) => [r.id, noteRecette(c, r, { semaineAvant, fixe })]));
  liste.sort((a, b) => (notes.get(b.id) ?? 0) - (notes.get(a.id) ?? 0));
  const connus = liste.filter((r) => recetteConnue(m, r));
  const nouveaux = liste.filter((r) => !recetteConnue(m, r));
  const nbNouveaux = Math.min(nouveaux.length, Math.max(NOUVEAUTES[mode][repasId], nombre - connus.length));
  const choix = connus.slice(0, nombre - nbNouveaux).concat(nouveaux.slice(0, nbNouveaux));
  choix.forEach((r) => pris.add(r.id));
  return choix;
}

/** Prévoit les jours de la semaine à partir de « debut » (modifie c.d.menus) */
function genererSemaine(c: Contexte, lundi: string, debut: string): void {
  const m = c.d.menus;
  const { mode } = m;
  if (mode === "sans") return;
  const semaine = m.semaines[lundi] || (m.semaines[lundi] = {});
  const avant = m.semaines[ajouterJours(lundi, -7)] || {};
  const semaineAvant = [...new Set(Object.values(avant).flatMap((j) => Object.values(j.repas).map((x) => x.r)))];
  const { jour: auj, heure } = c.quand;
  const pris = new Set<string>();
  const plats = Object.fromEntries(REPAS.map((r) => [r.id, choisirPlats(c, mode, r.id, pris, semaineAvant)])) as Record<RepasId, Recette[]>;
  const suivant: Partial<ParRepas> = {};
  for (const d of suiteDeJours(debut, ajouterJours(lundi, 6))) {
    const j: JourMenu = { cible: 0, repas: {} };
    REPAS.forEach((r) => {
      if (d === auj && (heure >= FIN_REPAS[r.id] || (c.d.journal[d]?.[r.id] || []).length)) return; // déjà mangé
      const liste = plats[r.id];
      const hier = recettesDuJour(m, ajouterJours(d, -1));
      const demain = recettesDuJour(m, ajouterJours(d, 1));
      for (let i = 0; i < liste.length; i += 1) {
        const rang = ((suivant[r.id] || 0) + i) % liste.length;
        const plat = liste[rang];
        if (hier.includes(plat.id) || demain.includes(plat.id) || (plat.veille && d === auj)) continue;
        j.repas[r.id] = { r: plat.id };
        suivant[r.id] = rang + 1;
        break;
      }
    });
    semaine[d] = j;
    ajusterJour(c, d, j);
  }
}

/** Des plats pour remplacer celui-ci : pas la veille, ni le jour même, ni le lendemain */
function platsDeRechange(c: Contexte, cle: string, repasId: RepasId, genre?: "vite" | "cuisiner" | null): Recette[] {
  const m = c.d.menus;
  const voisines = [-1, 0, 1].flatMap((i) => recettesDuJour(m, ajouterJours(cle, i)));
  const limite = VITE_FAIT[repasId];
  return RECETTES.filter((r) => memeTypeDeRepas(r, repasId) && recettePermise(r, c.exclusions) && m.avis[r.id] !== -1
    && !voisines.includes(r.id) && !(r.veille && cle <= c.quand.jour)
    && (!genre || (genre === "vite" ? r.min <= limite : r.min > limite)))
    .map((r) => ({ r, note: noteRecette(c, r) + (r.repas === repasId ? 1 : 0) }))
    .sort((a, b) => b.note - a.note).map((x) => x.r);
}

export type PlatPropose = { r: Recette; lignes: LigneMenu[] };
/** Changer un plat : 3 idées au plus, « vite fait » ou « envie de cuisiner », avec des kcal proches */
export function ideesPourChanger(d: DonneesMenus, quand: Quand, cle: string, repasId: RepasId, genre: "vite" | "cuisiner" = "vite"): { k: number; plats: PlatPropose[] } {
  const c = contexte(d, quand);
  const k = repasPrevu(d.menus, cle, repasId)?.k ?? Math.round(c.plan.cible * PART_REPAS[repasId]);
  const plats = platsDeRechange(c, cle, repasId, repasId === "collation" ? null : genre) // toutes les collations sont rapides
    .map((r) => ({ r, lignes: quantitesRecette(c, r, k) }))
    .filter((p) => Math.abs(kcalLignes(p.lignes) - k) <= Math.max(60, k * 0.12)).slice(0, 3);
  return { k, plats };
}

/** Menus arrêtés : un plat choisi pour un jour s'en va s'il devient interdit (allergie, refus). Rien n'est proposé à sa place. */
function retirerInterdits(c: Contexte): boolean {
  let change = false;
  Object.values(c.d.menus.semaines).forEach((s) => Object.entries(s).forEach(([d, j]) => {
    if (d < c.quand.jour) return;
    (Object.keys(j.repas) as RepasId[]).forEach((repasId) => {
      const x = j.repas[repasId];
      if (!x?.seul || repasEntame(c.d, d, repasId) || recettePermise(RECETTE_PAR_ID.get(x.r), c.exclusions)) return;
      delete j.repas[repasId];
      change = true;
    });
  }));
  return change;
}

function mettreAJour(c: Contexte): boolean {
  const m = c.d.menus;
  if (m.mode === "sans") return retirerInterdits(c);
  const auj = c.quand.jour;
  const lundi = lundiDe(auj);
  let change = false;
  if (!m.semaines[lundi]) { genererSemaine(c, lundi, auj); change = true; }
  const prochain = ajouterJours(lundi, 7);
  if (jourSemaine(auj) === 6 && !m.semaines[prochain]) { genererSemaine(c, prochain, prochain); change = true; } // le dimanche : la semaine d'après
  Object.values(m.semaines).forEach((semaine) => Object.entries(semaine).forEach(([d, j]) => {
    if (d < auj) return;
    let refaire = Math.abs(j.cible - c.plan.cible) >= 30;
    (Object.keys(j.repas) as RepasId[]).forEach((repasId) => {
      const x = j.repas[repasId];
      if (!x || repasEntame(c.d, d, repasId) || recettePermise(RECETTE_PAR_ID.get(x.r), c.exclusions)) return;
      const autre = platsDeRechange(c, d, repasId)[0];
      if (autre) j.repas[repasId] = { r: autre.id }; else delete j.repas[repasId];
      refaire = true;
    });
    if (refaire) { ajusterJour(c, d, j); change = true; }
  }));
  // On ne garde que la semaine d'avant, celle-ci et la suivante
  const garder = ajouterJours(lundi, -7);
  [m.semaines, m.courses].forEach((o) => Object.keys(o).forEach((l) => { if (l < garder) { delete o[l]; change = true; } }));
  return change;
}

/** Avant d'afficher un menu : crée la semaine si besoin, et suit l'objectif, les refus et les allergies */
export function majMenus(d: DonneesMenus, quand: Quand): { change: boolean; menus: Menus } {
  const c = contexte(d, quand);
  const change = mettreAJour(c);
  return { change, menus: change ? c.d.menus : d.menus };
}

/** Recalcule les quantités des repas à venir (après une correction au bilan) */
export function recalculerMenus(d: DonneesMenus, quand: Quand): Menus {
  const c = contexte(d, quand);
  Object.values(c.d.menus.semaines).forEach((s) => Object.entries(s).forEach(([cle, j]) => { if (cle >= quand.jour) ajusterJour(c, cle, j); }));
  return c.d.menus;
}

/** Nouveau réglage : on refait les menus à partir de demain */
export function changerModeMenus(d: DonneesMenus, quand: Quand, mode: ModeMenus): Menus {
  const c = contexte(d, quand);
  const m = c.d.menus;
  const avant = m.mode;
  m.mode = mode;
  if (mode === "sans" || avant === mode) return m;
  const lundi = lundiDe(quand.jour);
  delete m.semaines[ajouterJours(lundi, 7)];
  const semaine = m.semaines[lundi];
  if (semaine) {
    const demain = ajouterJours(quand.jour, 1);
    Object.keys(semaine).forEach((j) => { if (j >= demain) delete semaine[j]; });
    genererSemaine(c, lundi, demain);
  }
  mettreAJour(c);
  return m;
}

/** Les lignes d'un repas : celles du menu (mangées ou non), puis les ajouts hors menu */
export function lignesDuRepas(d: DonneesMenus, cle: string, repasId: RepasId) {
  const journal = d.journal[cle]?.[repasId] || [];
  const m = repasPrevu(d.menus, cle, repasId);
  if (!m) return journal;
  const prevues = m.lignes.map((l) => {
    const id = idLignePrevue(cle, repasId, l.a);
    return journal.find((x) => x.id === id) || { id, alimentId: l.a, mange: null, prevu: l.g };
  });
  return prevues.concat(journal.filter((x) => !prevues.includes(x)) as typeof prevues);
}

/** Ce qu'on a mangé pour un aliment du menu : la ligne à mettre dans le journal, et la recette mangée */
export function noterLignePrevue(menus: Menus, cle: string, repasId: RepasId, a: string, mange: number): { ligne: LigneRepas; recette: string } | null {
  const m = repasPrevu(menus, cle, repasId);
  const prevue = m?.lignes.find((l) => l.a === a);
  return m && prevue ? { ligne: { id: idLignePrevue(cle, repasId, a), alimentId: a, mange, prevu: prevue.g }, recette: m.r } : null;
}
