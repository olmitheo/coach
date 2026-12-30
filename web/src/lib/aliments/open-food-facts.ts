import { z } from "zod";
import type { Produit, TypeProduit } from "./produit";

// La réponse d'Open Food Facts, ramenée à ce dont l'appli a besoin. C'est une base libre, remplie par ses
// utilisateurs : un champ bizarre est oublié, et la personne vérifie tout avant d'enregistrer.

export const CHAMPS_OFF = "code,product_name,product_name_fr,brands,nutriments,serving_size,serving_quantity,quantity,categories_tags";

const mot = z.string().optional().catch(undefined);
const formeOff = z.object({
  status: z.unknown().optional(),
  product: z.object({
    product_name: mot, product_name_fr: mot, brands: mot, serving_size: mot, quantity: mot,
    serving_quantity: z.unknown().optional(),
    categories_tags: z.array(z.string()).optional().catch(undefined),
    nutriments: z.record(z.string(), z.unknown()).optional().catch(undefined),
  }).optional().catch(undefined),
});

function nombre(v: unknown): number | null {
  if ((typeof v !== "number" && typeof v !== "string") || v === "" || !Number.isFinite(Number(v))) return null;
  return Math.round(Number(v) * 10) / 10;
}

/** Boisson, complément ou aliment ? D'après les catégories (modifiable ensuite) */
export function typeProduit(p: { categories_tags?: string[]; quantity?: string }): Exclude<TypeProduit, "aliment"> | null {
  const c = p.categories_tags ?? [];
  if (c.some((x) => /^en:(.*-)?(dietary-supplements|bodybuilding-supplements|protein-powders|protein-bars|whey-proteins?|creatine)/.test(x))) return "complement";
  const enPoids = /\d\s*(g|kg)\b/i.test(p.quantity ?? ""); // une poudre à diluer se pèse
  if (!enPoids && c.some((x) => /^en:(beverages|milks|plant-based-milk-alternatives|plant-milks)$/.test(x))) return "boisson";
  return null;
}

/** « 33 cl » → 330 ; rien au-delà de 50 cl, ni pour un lot (« 6 x 33 cl ») */
export function volumePaquet(texte = ""): number | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b/i.exec(texte);
  if (!m) return null;
  const ml = Number(m[1].replace(",", ".")) * ({ ml: 1, cl: 10, l: 1000 }[m[2].toLowerCase()] ?? 0);
  return ml > 0 && ml <= 500 ? ml : null;
}

/** Le formulaire rempli avec la fiche du produit, ou null si Open Food Facts ne le connaît pas */
export function produitDepuisOff(code: string, reponse: unknown): Produit | null {
  const lue = formeOff.safeParse(reponse);
  if (!lue.success || lue.data.status !== 1 || !lue.data.product) return null;
  const p = lue.data.product;
  const n = p.nutriments ?? {};
  const kj = nombre(n["energy-kj_100g"]);
  const direct = nombre(n["energy-kcal_100g"]);
  const kcal = direct ?? (kj === null ? null : kj / 4.184);
  const type = typeProduit(p) ?? "aliment";
  // Une boisson sans portion indiquée : la canette ou la petite bouteille entière
  const portion = nombre(p.serving_quantity) || (type === "boisson" ? volumePaquet(p.quantity) : null);
  return {
    nom: (p.product_name_fr || p.product_name || "").trim().slice(0, 80),
    marque: (p.brands ?? "").split(",")[0].trim().slice(0, 60),
    type,
    kcal: kcal === null ? null : Math.round(kcal),
    p: nombre(n.proteins_100g), g: nombre(n.carbohydrates_100g), l: nombre(n.fat_100g),
    ...(direct === null && kj !== null ? { depuisKj: true } : {}),
    portion: portion && portion > 0 ? portion : null,
    ...(portion && portion > 0 && p.serving_size?.trim() ? { portionTexte: p.serving_size.trim().slice(0, 80) } : {}),
    code,
    origine: "off",
  };
}
