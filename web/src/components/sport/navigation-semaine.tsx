import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ajouterJours, dateCourte } from "@/lib/calculs/dates";

type Props = { lundi: string; precedente: (() => void) | null; suivante: (() => void) | null };

/** « Du 28 déc. au 3 janv. », avec la semaine d'avant et celle d'après */
export function NavigationSemaine({ lundi, precedente, suivante }: Props) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p aria-live="polite" className="min-w-0 text-base text-muted-foreground">Du {dateCourte(lundi)} au {dateCourte(ajouterJours(lundi, 6))}</p>
      <div className="-mr-3 flex shrink-0">
        <Button variant="ghost" size="icon" aria-label="Semaine précédente" disabled={!precedente} onClick={() => precedente?.()}>
          <ChevronLeft aria-hidden="true" className="size-6" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Semaine suivante" disabled={!suivante} onClick={() => suivante?.()}>
          <ChevronRight aria-hidden="true" className="size-6" />
        </Button>
      </div>
    </div>
  );
}
