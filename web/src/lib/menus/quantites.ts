import { portionsPour } from "@/lib/aliments/catalogue";
import { REPAS } from "@/lib/calculs/repas";
import type { DonneesMenus, JourMenu, LigneMenu } from "@/lib/types";
import { type Contexte, ingredient, kcalLignes, OEUF, PART_REPAS, PETITS_INGREDIENTS, repasEntame } from "./base";
import { type Recette, RECETTE_PAR_ID } from "./recettes";

function arrondirGrammes(g: number): number {
  return g < 20 ? Math.max(1, Math.round(g)) : g < 100 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10;
}
export function poidsOeuf(d: Pick<DonneesMenus, "poidsUnites">): number {
  return portionsPour(ingredient(OEUF), d.poidsUnites)[0].g;
}

/** Une recette, avec des quantités ajustées pour arriver aux kcal voulues */
export function quantitesRecette({ d, plan }: Pick<Contexte, "d" | "plan">, r: Recette, kcal: number, sans: string[] = []): LigneMenu[] {
  const { ajust } = d.menus;
  const parts = r.ingredients.filter(([a]) => !sans.includes(a)).map(([a, g]) => ({ a, g: g * (ajust[a]?.f || 1) }));
  if (!parts.length) return [];
  // Repas trop pauvre en protéines pour l'objectif du jour : un peu plus de viande, poisson, skyr… (65 % au plus)
  const maigres = parts.filter((l) => l.a !== OEUF && !ajust[l.a] && ingredient(l.a).p * 4 > ingredient(l.a).kcal * 0.5 && !PETITS_INGREDIENTS.includes(l.a));
  const proteines = () => parts.reduce((t, l) => t + (ingredient(l.a).p * l.g) / 100, 0) / kcalLignes(parts);
  for (let i = 0; i < 5 && maigres.length && proteines() < plan.proteines / plan.cible; i += 1) maigres.forEach((l) => { l.g *= 1.105; });
  const f = Math.max(0.55, Math.min(2.2, kcal / kcalLignes(parts)));
  const lignes = parts.map((l) => {
    const oeuf = l.a === OEUF ? poidsOeuf(d) : 0; // des œufs entiers
    return { a: l.a, g: oeuf ? Math.max(1, Math.round((l.g * f) / oeuf)) * oeuf : arrondirGrammes(l.g * f) };
  });
  // Les arrondis décalent un peu le total : l'ingrédient principal rattrape la différence
  const kcalDe = (l: LigneMenu) => ingredient(l.a).kcal * l.g;
  const principal = lignes.filter((l) => l.a !== OEUF && !ajust[l.a]).sort((x, y) => kcalDe(y) - kcalDe(x))[0];
  if (principal && f > 0.55 && f < 2.2) {
    const manque = ((kcal - kcalLignes(lignes)) / ingredient(principal.a).kcal) * 100;
    const voulu = Math.max(principal.g * 0.7, Math.min(principal.g * 1.4, principal.g + manque));
    principal.g = voulu < 20 ? Math.max(1, Math.round(voulu)) : Math.round(voulu / 5) * 5;
  }
  return lignes;
}

/**
 * Répartit l'objectif du jour entre les repas prévus (modifie j). Le dîner complète pour tomber juste.
 * Un repas sans plat garde sa part de kcal : les autres ne grossissent pas à sa place.
 */
export function ajusterJour(c: Contexte, cle: string, j: JourMenu): void {
  j.cible = c.plan.cible;
  let parts = 0;
  let somme = 0;
  REPAS.forEach((r) => {
    const m = j.repas[r.id];
    const recette = m && RECETTE_PAR_ID.get(m.r);
    if (!m || !recette) return;
    parts += PART_REPAS[r.id];
    if (!repasEntame(c.d, cle, r.id) && !m.fixe) {
      const part = j.cible * PART_REPAS[r.id];
      const reste = j.cible * parts - somme;
      m.k = Math.round(r.id === "diner" ? Math.max(part * 0.7, Math.min(part * 1.3, reste)) : part);
      m.lignes = quantitesRecette(c, recette, m.k, m.sans);
    }
    somme += kcalLignes(m.lignes ?? []);
  });
}
