import "server-only";

import { trouverAliment } from "@/lib/aliments/catalogue";
import { RECETTES } from "@/lib/menus/recettes";

/** Le nom de chaque ingrédient des recettes. Fait sur le serveur : la grande table des aliments n'est pas envoyée au téléphone. */
export function nomsIngredients(): Record<string, string> {
  const ids = new Set(RECETTES.flatMap((r) => r.ingredients.map(([a]) => a)));
  return Object.fromEntries([...ids].map((id) => [id, trouverAliment(id)?.nom ?? id]));
}
