import { describe, expect, it } from "vitest";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { EXPRESSIONS_ALLERGIES, ingredientsSansMot, lireAllergies, texteAlerteAllergies } from "@/lib/menus/allergies";
import { exclusionsMenus, recettePermise, texteExclusions } from "@/lib/menus/exclusions";
import { RECETTES } from "@/lib/menus/recettes";
import type { Profil } from "@/lib/types";
import { AncienMoteur } from "./ancien-moteur";

// Les allergies ne suivent PAS l'ancienne appli : règle de prudence demandée le 28 décembre 2026.
// Un mot non reconnu avec certitude déclenche toujours l'alerte, jamais un retrait partiel silencieux.

const nom = (id: string) => trouverAliment(id)?.nom ?? id;
const INGREDIENTS = [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))];
const retires = (texte: string) => [...lireAllergies(texte).ids].map(nom).sort();
const profil = (coachNotes: Profil["coachNotes"]) => ({ coachNotes }) as Profil;

// Écrit à la main, sans regarder le code : ce qui doit partir pour chaque mot, d'après le nom des ingrédients
const GLUTEN = /avoine|muesli|pain|pâtes|tortilla|boulgour|sauce soja|semoule|béchamel/i;
const LAIT = /lait demi|skyr|beurre doux|yaourt|fromage blanc|parmesan|emmental|feta|petit-suisse|béchamel|crème|mozzarella/i;
const COQUE = /amande|muesli/i;
const ATTENDU: [string, RegExp][] = [
  ["fruits secs", /amande|muesli|cacahuète/i],
  ["froment", GLUTEN],
  ["farine", GLUTEN],
  ["fruits rouges", /framboise|myrtille|muesli/i],
  ["gluten", GLUTEN], ["blé", GLUTEN], ["farine de blé", GLUTEN], ["maladie cœliaque", GLUTEN], ["seigle", GLUTEN], ["épeautre", GLUTEN],
  ["lactose", LAIT], ["lait", LAIT], ["protéines de lait de vache", LAIT], ["APLV", LAIT], ["caséine", LAIT], ["fromage", LAIT], ["produits laitiers", LAIT],
  ["fruits à coque", COQUE], ["noix", COQUE], ["noisettes", COQUE], ["noix de cajou", COQUE],
  ["arachides", /cacahuète|muesli/i], ["cacahuètes", /cacahuète|muesli/i],
  ["œufs", /^œuf/i], ["blanc d’œuf", /^œuf/i],
  ["soja", /soja|tofu/i], ["sésame", /muesli|pain/i], ["céleri", /sauce tomate/i],
  ["poisson", /saumon|thon|cabillaud/i], ["crustacés", /crevette/i], ["fruits de mer", /crevette/i],
  ["porc", /jambon blanc/i], ["miel", /miel|muesli/i], ["kiwi", /kiwi/i],
  ["pomme", /^pomme$|muesli/i], ["pomme de terre", /pomme de terre/i], ["petits pois", /petits pois/i], ["haricots rouges", /haricots rouges/i],
  ["lait de coco", /coco|muesli/i],
];

describe("allergies : un test par mot", () => {
  it.each(ATTENDU)("« %s » retire tout ce qu'il faut, et rien d'autre", (mot, attendu) => {
    expect(retires(mot)).toEqual(INGREDIENTS.map(nom).filter((n) => attendu.test(n)).sort());
    expect(lireAllergies(mot).inconnues).toEqual([]);
    for (const r of RECETTES.filter((x) => recettePermise(x, lireAllergies(mot)))) {
      for (const [a] of r.ingredients) expect(nom(a), r.nom).not.toMatch(attendu);
    }
  });
});

describe("allergies : dans le doute, l'alerte", () => {
  it.each(["fruits", "sulfites", "histamine", "épices", "noix de muscade", "lait sauf fromage", "blé noir", "farin", "froments rouges", "xyz", "tout", "?", "fruits rares", "beurre de karité", "graines", "maïs", "gluten léger xyz"])("« %s » n'est pas reconnu : alerte", (mot) => {
    expect(lireAllergies(mot).inconnues).toEqual([mot]);
    expect(texteAlerteAllergies(lireAllergies(mot))).toContain(mot);
  });
  it("un mot connu à côté d'un mot inconnu : on retire, et on prévient quand même", () => {
    const a = lireAllergies("Allergie sévère au lait, wasabi et noix");
    expect(a.inconnues).toEqual(["wasabi"]);
    expect([...a.ids].map(nom)).toEqual(expect.arrayContaining(["Lait demi-écrémé", "Amandes"]));
  });
  it("chaque mot de l'utilisateur est soit connu, soit signalé", () => {
    for (const { ecrits } of EXPRESSIONS_ALLERGIES) for (const e of ecrits) {
      expect(lireAllergies(e).inconnues, e).toEqual([]);
      for (const faux of [`${e} zzz`, `zzz ${e}`, `zz${e}`, `${e}zz`]) expect(lireAllergies(faux).inconnues, faux).toEqual([faux]);
    }
  });
  it("aucune allergie écrite : ni retrait, ni alerte", () => {
    for (const vide of ["", " ", "aucune", "Aucune allergie", "rien", "non", undefined]) expect(lireAllergies(vide)).toEqual({ ids: new Set(), inconnues: [] });
    expect(texteAlerteAllergies({ inconnues: [] })).toBeNull();
  });
  it("chaque ingrédient des recettes peut être retiré par un mot, et chaque code existe", () => {
    expect(ingredientsSansMot().map(nom)).toEqual([]);
    for (const { ids } of EXPRESSIONS_ALLERGIES) for (const id of ids) expect(INGREDIENTS, id).toContain(id);
  });
  it("le Profil montre l'allergie inconnue ; les refus gardent leur règle", () => {
    const e = exclusionsMenus(profil({ allergies: "wasabi", refus: "champignons" }));
    expect(e).toEqual({ ids: new Set(), inconnus: ["wasabi"], allergiesInconnues: ["wasabi"] });
    expect(texteExclusions(profil({ allergies: "wasabi" }))).toContain("Pas reconnu : wasabi.");
  });
});

it("la différence voulue avec l'ancienne appli : ce que ces mots laissaient au menu sans alerte", () => {
  const ancien = new AncienMoteur();
  const avant = (mot: string) => ancien.calculer({ profil: { coachNotes: { allergies: mot } } }, { jour: "2026-12-28", heure: 9 }, "(() => { const e = exclusionsMenus(); return [[...e.ids], e.allergiesInconnues.length]; })()") as [string[], number];
  for (const mot of ["fruits secs", "froment", "farine", "fruits rouges"]) {
    const [ids, alertes] = avant(mot);
    expect(alertes, mot).toBe(0);
    expect([...lireAllergies(mot).ids].filter((id) => !ids.includes(id)).length, mot).toBeGreaterThan(0);
  }
});
