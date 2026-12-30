import { NOMS_SOURCE, phraseOrigine } from "@/lib/calculs/detail";
import type { OrigineDepense as Origine } from "@/lib/calculs/installation";
import { fmt } from "@/lib/calculs/nombres";

/** Ce que tu dépenses par jour, et d'où vient ce chiffre */
export function OrigineDepense({ origine }: { origine: Origine }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3 text-base">
        <span>
          Dépense : <strong className="font-semibold">{fmt(origine.kcal)} kcal</strong>
        </span>
        <span className="shrink-0 rounded-full border border-input px-2.5 py-0.5 text-base">
          {NOMS_SOURCE[origine.source]}
        </span>
      </div>
      <p className="text-base text-muted-foreground">{phraseOrigine(origine)}</p>
    </div>
  );
}
