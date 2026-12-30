import { describe, expect, it } from "vitest";
import { alimentParCode, lireCodeBarres } from "@/lib/aliments/code-barres";
import { produitDepuisOff, typeProduit, volumePaquet } from "@/lib/aliments/open-food-facts";
import { alimentDepuisProduit, remarquesValeurs } from "@/lib/aliments/produit";
import { formeAlimentPerso } from "@/lib/formes/aliments";
import { formeDemandeProduit, formeReponseProduit } from "@/lib/formes/produit";
import type { Aliment } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";

const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-30", heure: 9 };
const calculer = (expression: string, args: unknown) => ancien.calculer({}, MOMENT, expression, args);

// Des fiches inventées, avec les défauts que l'on trouve dans une base remplie à la main
const n = { "energy-kcal_100g": 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.94 };
const FICHES: Record<string, unknown>[] = [
  { product_name_fr: " Pâte à tartiner ", product_name: "Spread", brands: "Marque A,Marque B", nutriments: n, serving_size: "1 cuillère (15 g)", serving_quantity: 15, quantity: "400 g" },
  { product_name: "Cola", nutriments: { "energy-kj_100g": 180, carbohydrates_100g: "10.6" }, quantity: "33 cl", categories_tags: ["en:beverages"] },
  { product_name: "Whey", brands: "", nutriments: { ...n, "energy-kcal_100g": "" }, serving_quantity: "30", categories_tags: ["en:protein-powders"] },
  { product_name: "Poudre", nutriments: {}, quantity: "500 g", categories_tags: ["en:beverages"] },
  { product_name: "Lait", nutriments: n, serving_quantity: -3, quantity: "1 l", categories_tags: ["en:milks"] },
  {},
];

describe("mêmes résultats que l'ancien scan", () => {
  it("les fiches d'Open Food Facts", async () => {
    for (const product of FICHES) {
      const reponse = { status: 1, product };
      const attendu = await (calculer("(fetch = async () => ({ ok: true, status: 200, json: async () => args }), produitOpenFoodFacts('3017620422003'))", reponse) as Promise<Record<string, unknown> & { portion: { g: number; texte: string } | null }>);
      const p = produitDepuisOff("3017620422003", reponse);
      memeResultat(JSON.stringify(product),
        [attendu.nom, attendu.marque, attendu.type ?? "aliment", attendu.kcal, attendu.p, attendu.g, attendu.l, attendu.depuisKj, attendu.portion?.g ?? null, attendu.portion?.texte || null, attendu.code],
        [p?.nom, p?.marque, p?.type, p?.kcal, p?.p, p?.g, p?.l, !!p?.depuisKj, p?.portion, p?.portionTexte ?? null, p?.code]);
      expect(formeReponseProduit.safeParse({ produit: p }).success).toBe(true);
    }
  });

  it("le type, le volume et les codes", () => {
    const volumes = ["33 cl", "330ml", "0,5 L", "1 l", "6 x 33 cl", "", "250 g", "50cl"];
    memeResultat("volumes", calculer("args.map(volumePaquet)", volumes), volumes.map((v) => volumePaquet(v)));
    const types = FICHES.map((f) => ({ quantity: f.quantity as string | undefined, categories_tags: f.categories_tags as string[] | undefined }));
    memeResultat("types", calculer("args.map(typeProduit)", types), types.map(typeProduit));
    const codes = ["3017620422003", " 3 017620 422003 ", "1234567", "12345678", "123456789012345", "abc", ""];
    memeResultat("codes", calculer("args.map(lireCodeBarres)", codes), codes.map(lireCodeBarres));
  });
});

describe("le scan", () => {
  const produit = produitDepuisOff("0012345678905", { status: 1, product: FICHES[0] });

  it("inconnu ou illisible : rien, jamais une erreur", () => {
    for (const r of [null, "x", {}, { status: 0 }, { status: 1 }, { status: 1, product: "x" }, { status: 0, product: FICHES[0] }]) expect(produitDepuisOff("12345678", r)).toBeNull();
    expect(produitDepuisOff("12345678", { status: 1, product: { product_name: 12, brands: [], nutriments: { proteins_100g: {}, fat_100g: "x", "energy-kcal_100g": Infinity }, categories_tags: "x" } }))
      .toMatchObject({ nom: "", marque: "", type: "aliment", kcal: null, p: null, l: null });
  });

  it("un produit gardé se retrouve par son code, sauf supprimé", () => {
    expect(produit).not.toBeNull();
    const a = alimentDepuisProduit(produit!, "u1");
    expect(formeAlimentPerso.safeParse(a).success).toBe(true);
    expect(a).toMatchObject({ code: "0012345678905", origine: "off" });
    expect(a.unites?.[0]).toMatchObject({ un: "cuillère", g: 15 });
    expect(alimentParCode("12345678905", [a])).toBe(a);
    expect(alimentParCode("99999999", [a])).toBeNull();
    expect(alimentParCode("12345678905", [{ ...a, supprime: true } as Aliment])).toBeNull();
  });

  it("calories venues des kJ : signalé", () => {
    expect(remarquesValeurs(produitDepuisOff("12345678", { status: 1, product: FICHES[1] })!)).toContain("Les calories ont été calculées à partir des kJ.");
  });

  it("seuls des chiffres partent vers Open Food Facts", () => {
    for (const code of ["../../x12345678", "12345678?x=1", "1234567", "123456789012345", "12345678\n", 12345678]) expect(formeDemandeProduit.safeParse({ code }).success).toBe(false);
    expect(formeDemandeProduit.safeParse({ code: "12345678", nom: "x" }).success).toBe(false);
    expect(formeDemandeProduit.safeParse({ code: "12345678" }).success).toBe(true);
  });
});
