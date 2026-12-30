import { ChevronRight } from "lucide-react";
import { texteTotalRecette } from "@/lib/menus/textes";
import type { PlatPropose } from "@/lib/menus/semaine";

/** Un plat proposé : le toucher ouvre sa recette */
export function CartePlat({ plat, note, ouvrir }: { plat: PlatPropose; note?: string; ouvrir: () => void }) {
  return (
    <button
      type="button"
      onClick={ouvrir}
      className="flex w-full items-center gap-3 rounded-carte bg-card p-carte text-left shadow-carte outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="min-w-0 flex-1 text-base">
        <span className="block font-semibold">{plat.r.nom}</span>
        <span className="block text-muted-foreground">{texteTotalRecette(plat.r, plat.lignes)}</span>
        {note && <span className="block text-muted-foreground">{note}</span>}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </button>
  );
}
