import { describe, expect, it } from "vitest";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { lireAllergies } from "@/lib/menus/allergies";
import { recettePermise } from "@/lib/menus/exclusions";
import { RECETTES } from "@/lib/menus/recettes";
import { lireRefus, VOCABULAIRE_REFUS } from "@/lib/menus/refus";
import { AncienMoteur } from "./ancien-moteur";
import { ALIMENTS_INVENTES } from "./profils-inventes";

// Les refus (« je n'aime pas ») : même reconnaissance prudente que les allergies, demandée le 28 décembre 2026.

const nom = (id: string) => trouverAliment(id)?.nom ?? id;
const INGREDIENTS = [...new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)))];
const retires = (texte: string) => [...lireRefus(texte).ids].map(nom).sort();

const GLUTEN = /avoine|muesli|pain|pâtes|tortilla|boulgour|sauce soja|semoule|béchamel/i;
const FROMAGE = /fromage blanc|parmesan|emmental|feta|petit-suisse|mozzarella/i;
const VIANDE = /poulet|dinde|bœuf|jambon/i;
const RIEN = /^$/;
// Écrit à la main, sans regarder le code
const ATTENDU: [string, RegExp][] = [
  ["fruits rouges", /framboise|myrtille/i], ["fruits secs", /amande|muesli|cacahuète/i], ["froment", GLUTEN], ["farine", GLUTEN], ["gluten", GLUTEN],
  ["pain", /pain/i], ["pâtes", /pâtes/i], ["semoule", /semoule/i], ["riz", /riz/i], ["quinoa", /quinoa/i], ["flocons d’avoine", /avoine/i], ["muesli", /muesli/i],
  ["fromage", FROMAGE], ["fromage blanc", /fromage blanc/i], ["feta", /feta/i], ["beurre", /beurre doux/i], ["beurre de cacahuète", /cacahuète/i], ["yaourts", /yaourt/i], ["crème", /^crème/i], ["skyr", /skyr/i],
  ["œufs", /^œuf/i], ["poisson", /saumon|thon|cabillaud/i], ["saumon", /saumon/i], ["thon", /thon/i], ["crevettes", /crevette/i], ["fruits de mer", /crevette/i],
  ["viande", VIANDE], ["bœuf", /bœuf/i], ["porc", /jambon/i], ["jambon", /jambon/i], ["poulet", /poulet/i], ["dinde", /dinde/i], ["végétarien", /poulet|dinde|bœuf|jambon|saumon|thon|cabillaud|crevette/i],
  ["vegan", /poulet|dinde|bœuf|jambon|saumon|thon|cabillaud|crevette|^œuf|lait demi|skyr|beurre doux|yaourt|fromage blanc|parmesan|emmental|feta|petit-suisse|béchamel|crème|mozzarella|miel|muesli/i],
  ["pomme", /^pomme$/i], ["pommes de terre", /pomme de terre/i], ["banane", /banane/i], ["kiwi", /kiwi/i], ["avocat", /avocat/i], ["framboises", /framboise/i], ["lait de coco", /coco/i], ["miel", /miel/i],
  ["courgettes", /courgette/i], ["brocoli", /brocoli/i], ["épinards", /épinard/i], ["chou-fleur", /chou-fleur/i], ["poivrons", /poivron/i], ["oignons", /oignon/i], ["carottes", /carotte/i], ["concombre", /concombre/i], ["tomates", /tomate/i],
  ["haricots rouges", /haricots rouges/i], ["haricots verts", /haricots verts/i], ["petits pois", /petits pois/i], ["pois chiches", /pois chiches/i], ["lentilles", /lentille/i], ["tofu", /tofu/i],
  ["champignons", RIEN], ["chocolat", RIEN], ["olives", RIEN], ["chou", RIEN], ["fraises", RIEN],
];

describe("refus : un test par mot", () => {
  it.each(ATTENDU)("« %s » retire cet aliment, et rien d'autre", (mot, attendu) => {
    expect(retires(mot)).toEqual(INGREDIENTS.map(nom).filter((n) => attendu.test(n)).sort());
    expect(lireRefus(mot).inconnus).toEqual([]);
    for (const r of RECETTES.filter((x) => recettePermise(x, lireRefus(mot)))) for (const [a] of r.ingredients) expect(nom(a), r.nom).not.toMatch(attendu);
  });
});

describe("refus : dans le doute, on le dit", () => {
  it.each(["fruits", "rouges", "fruits rares", "wasabi", "tout sauf le thon", "farin", "pois gourmands", "lait sauf fromage"])("« %s » n'est pas reconnu", (mot) => {
    expect(lireRefus(mot).inconnus).toEqual([mot]);
  });
  it("une phrase entière est comprise", () => {
    expect(retires("Je n'aime pas les courgettes ni le brocoli")).toEqual(["Brocoli, cru", "Courgette, crue"]);
    expect(lireRefus("Je n'aime pas les courgettes ni le brocoli").inconnus).toEqual([]);
  });
  it("chaque mot du vocabulaire est compris en entier, jamais par morceau", () => {
    for (const [ecrits, ids] of VOCABULAIRE_REFUS) {
      for (const id of ids) expect(INGREDIENTS, id).toContain(id);
      for (const e of ecrits) {
        expect(lireRefus(e).inconnus, e).toEqual([]);
        for (const faux of [`${e} zzz`, `zz${e}`, `${e}zz`]) expect(lireRefus(faux).inconnus, faux).toEqual([faux]);
      }
    }
  });
  it("le nom exact d'un aliment créé par l'utilisateur est compris", () => {
    expect(lireRefus("barre maison", ALIMENTS_INVENTES)).toEqual({ ids: new Set(), inconnus: [] });
    expect(lireRefus("barre", ALIMENTS_INVENTES).inconnus).toEqual(["barre"]);
  });
  it("ne pas aimer le pain ne retire pas les pâtes, l'allergie si", () => {
    expect(retires("pain")).toEqual(["Pain complet"]);
    expect([...lireAllergies("pain").ids].map(nom)).toContain("Pâtes, crues");
  });
});

it("la différence voulue : l'ancienne appli retirait haricots rouges et poivron pour « fruits rouges »", () => {
  const avant = new AncienMoteur().calculer({ profil: { coachNotes: { refus: "fruits rouges" } } }, { jour: "2026-12-28", heure: 9 }, "[...exclusionsMenus().ids]") as string[];
  expect(avant.map(nom).sort()).toEqual(["Haricots rouges, en boîte, égouttés", "Poivron rouge, cru"]);
});

describe("le nom affiché de chaque ingrédient est compris, et le retire", () => {
  const court = (id: string) => nom(id).replace(/\(.*?\)|,.*$|\d+ %/g, "").replace(/\s+/g, " ").trim();
  it.each(INGREDIENTS.map((id) => [court(id), id]))("« %s »", (texte, id) => {
    for (const { ids, inconnus } of [lireRefus(texte), { ...lireAllergies(texte), inconnus: lireAllergies(texte).inconnues }]) {
      expect(inconnus).toEqual([]);
      expect([...ids]).toContain(id);
    }
  });
});
