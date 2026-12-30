import { libelleJour } from "@/lib/calculs/journal";
import { fmt } from "@/lib/calculs/nombres";
import { REPAS } from "@/lib/calculs/noms-repas";
import { kcalLignes, repasPrevu } from "@/lib/menus/base";
import { RECETTE_PAR_ID } from "@/lib/menus/recettes";
import type { Menus } from "@/lib/types";

type Props = { menus: Menus; jour: string; aujourdhui: string; ouvrir: () => void };

/** Un jour de la semaine prévue. Le toucher ouvre ce jour dans Repas. */
export function JourPrevu({ menus, jour, aujourdhui, ouvrir }: Props) {
  const plats = REPAS.flatMap((r) => {
    const p = repasPrevu(menus, jour, r.id);
    return p ? [{ id: r.id, repas: r.nom, plat: RECETTE_PAR_ID.get(p.r)?.nom, kcal: kcalLignes(p.lignes) }] : [];
  });
  const kcal = plats.reduce((t, p) => t + p.kcal, 0);
  return (
    <button
      type="button"
      onClick={ouvrir}
      className="flex w-full flex-col gap-3 rounded-carte bg-card p-carte text-left text-base shadow-carte outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex w-full flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{libelleJour(jour, aujourdhui)}</span>
        <span className="text-muted-foreground">{plats.length ? `${fmt(Math.round(kcal))} kcal` : "rien de prévu"}</span>
      </span>
      {plats.map((p) => (
        <span key={p.id} className="flex flex-col">
          <span className="text-muted-foreground">{p.repas}</span>
          <span>{p.plat}</span>
        </span>
      ))}
    </button>
  );
}
