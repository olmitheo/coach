import { ALIMENTS_LISTE } from "@/lib/aliments/catalogue";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { REPAS } from "@/lib/calculs/repas";
import { completerMenus } from "@/lib/menus/base";
import { RECETTES } from "@/lib/menus/recettes";
import type { DonneesMenus, Menus } from "@/lib/types";
import type { Moment } from "./ancien-moteur";
import { De, inventerPersonne } from "./profils-inventes";

// Les refus compris pareil par les deux applis
export const REFUS_PAREILS = ["champignons", "poisson", "courgettes, brocoli", "fromage blanc", "lait de coco", "porc", "viande", "végétarien", "pomme", "xyz", "fruits", "œufs", "aucun", "pois chiches et lentilles", "riz, quinoa", "charcuterie", "noix", "coco", "chocolat", "thon; tomate", "volaille", "fromage"];
const INGREDIENTS = [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))];

/** Une personne inventée avec des menus. allergies : les mots compris pareil par les deux applis */
export function inventerMenus(graine: number, allergies: string[]): { moment: Moment; donnees: DonneesMenus; de: De } {
  const { donnees, moment } = inventerPersonne(graine);
  const de = new De(graine + 500_000);
  const auj = moment.jour;
  const p = donnees.profil;
  if (de.chance(0.5)) {
    p.coachNotes = {};
    if (de.chance(0.6)) p.coachNotes.refus = Array.from({ length: de.entier(1, 3) }, () => de.parmi(REFUS_PAREILS)).join(", ");
    if (de.chance(0.5)) p.coachNotes.allergies = Array.from({ length: de.entier(1, 2) }, () => de.parmi(allergies)).join(", ");
  }
  const menus: Menus = completerMenus({ mode: de.parmi(["routine", "mixte", "mixte", "variete", "variete", "sans"] as const) });
  const refuseTout = de.chance(0.03);
  RECETTES.forEach((r) => {
    if (refuseTout || de.chance(0.1)) menus.avis[r.id] = -1;
    else if (de.chance(0.15)) menus.avis[r.id] = 1;
    if (de.chance(0.3)) menus.mange[r.id] = ajouterJours(auj, -de.entier(1, 40));
  });
  if (de.chance(0.4)) for (let i = 0; i < 4; i += 1) menus.ajust[de.parmi(INGREDIENTS)] = { f: de.entier(50, 180) / 100, date: ajouterJours(auj, -de.entier(0, 20)) };
  menus.placard = de.chance(0.2) ? [] : INGREDIENTS.filter(() => de.chance(0.6)).concat(de.chance(0.3) ? [de.parmi(ALIMENTS_LISTE).id, "uperso1", "inconnu"] : []);
  menus.courses = Object.fromEntries([-21, -7, 0].map((n) => [ajouterJours(lundiDe(auj), n), { c9100: 200 }]));
  // Deux semaines de lignes de menu notées, avec des écarts qui reviennent
  const rapport = Object.fromEntries(INGREDIENTS.map((a) => [a, de.parmi([1, 1, 1.15, 0.85, 1.3, 0.6, 2.5, 0.3])]));
  if (de.chance(0.6)) {
    for (let i = 1; i < 16; i += 1) {
      const jour = ajouterJours(auj, -i);
      const r = de.parmi(RECETTES);
      const lignes = r.ingredients.map(([a, g]) => ({ id: `m-${jour}-${r.repas}-${a}`, alimentId: a, prevu: g, mange: de.chance(0.1) ? null : Math.round(g * (de.chance(0.8) ? rapport[a] : 1)) }));
      donnees.journal[jour] = { ...donnees.journal[jour], [r.repas]: lignes };
    }
  }
  return { de, moment, donnees: { ...donnees, menus, poidsUnites: de.chance(0.3) ? { "c22000|oeuf": de.entier(45, 70) } : {} } };
}

/** Quelques jours plus tard : des repas du menu sont notés, l'objectif ou les refus ont pu changer */
export function avancer(de: De, d: DonneesMenus, moment: Moment): { moment: Moment; donnees: DonneesMenus } {
  const jour = ajouterJours(moment.jour, de.parmi([0, 0, 1, 2, 6, 8]));
  const donnees = structuredClone(d);
  Object.values(donnees.menus.semaines).forEach((s) => Object.entries(s).forEach(([cle, j]) => {
    REPAS.forEach((r) => {
      const m = j.repas[r.id];
      if (m && de.chance(0.2)) m.fixe = true;
      if (cle > jour || !m?.lignes || !de.chance(0.4)) return;
      donnees.journal[cle] = { ...donnees.journal[cle], [r.id]: [...(donnees.journal[cle]?.[r.id] ?? []), ...m.lignes.slice(0, de.entier(1, 4)).map((l) => ({ id: `m-${cle}-${r.id}-${l.a}`, alimentId: l.a, mange: l.g, prevu: l.g }))] };
    });
  }));
  if (de.chance(0.3)) donnees.profil.poids += 6;
  if (de.chance(0.4)) donnees.profil.coachNotes = { refus: de.parmi(REFUS_PAREILS) };
  return { moment: { jour, heure: de.entier(0, 23) }, donnees };
}
