import { ChevronRight } from "lucide-react";

/** Un réglage dans la liste : son nom, sa valeur. Le toucher l'ouvre. */
export function LigneReglage({ nom, valeur, ouvrir }: { nom: string; valeur: string; ouvrir: () => void }) {
  return (
    <li className="border-b last:border-b-0">
      <button type="button" onClick={ouvrir} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md py-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="min-w-0">
          <span className="block text-base font-medium">{nom}</span>
          <span className="block text-base text-muted-foreground">{valeur}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}
