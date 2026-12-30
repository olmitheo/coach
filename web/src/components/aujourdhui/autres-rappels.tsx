import { ChevronDown } from "lucide-react";
import type { Rappel } from "@/lib/calculs/textes-rappels";

/** Les rappels qui attendent leur tour : une ligne chacun, à toucher pour le lire en grand */
export function AutresRappels({ rappels, ouvrir }: { rappels: Rappel[]; ouvrir: (cle: Rappel["cle"]) => void }) {
  return (
    <ul aria-label="Autres rappels" className="flex flex-col px-carte">
      {rappels.map((r) => (
        <li key={r.cle} className="border-b last:border-b-0">
          <button type="button" onClick={() => ouvrir(r.cle)} className="flex min-h-11 w-full items-center justify-between gap-3 py-1.5 text-left text-base">
            {r.titre}
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </button>
        </li>
      ))}
    </ul>
  );
}
