import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/calculs/nombres";
import { kcalLignes, type RepasPret } from "@/lib/menus/base";
import type { Recette } from "@/lib/menus/recettes";

type Props = {
  plat: RepasPret;
  recette: Recette;
  ouvrirRecette: () => void;
  /** Absent : le repas est commencé, ou déjà passé */
  changer?: () => void;
};

/** Le plat du menu, en haut d'un repas */
export function PlatPrevu({ plat, recette, ouvrirRecette, changer }: Props) {
  return (
    <div className="flex flex-col">
      <p className="text-lg leading-snug font-semibold">{recette.nom}</p>
      <p className="text-base text-muted-foreground">{fmt(Math.round(kcalLignes(plat.lignes)))} kcal prévues · {recette.min} min</p>
      <div className="-ml-4 flex flex-wrap">
        <Button variant="link" onClick={ouvrirRecette} aria-label={`Recette : ${recette.nom}`}>Recette</Button>
        {changer && <Button variant="link" onClick={changer} aria-label={`Changer de plat : ${recette.nom}`}>Changer</Button>}
      </div>
    </div>
  );
}
