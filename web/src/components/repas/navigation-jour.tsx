import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ajouterJours } from "@/lib/calculs/dates";
import { libelleJour } from "@/lib/calculs/journal";

type Props = { jour: string; aujourdhui: string; changer: (jour: string) => void };

/** Le jour affiché, avec la veille et le lendemain */
export function NavigationJour({ jour, aujourdhui, changer }: Props) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p aria-live="polite" className="min-w-0 text-base text-muted-foreground">{libelleJour(jour, aujourdhui)}</p>
      <div className="-mr-3 flex shrink-0">
        <Button variant="ghost" size="icon" aria-label="Jour précédent" onClick={() => changer(ajouterJours(jour, -1))}>
          <ChevronLeft aria-hidden="true" className="size-6" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Jour suivant" onClick={() => changer(ajouterJours(jour, 1))}>
          <ChevronRight aria-hidden="true" className="size-6" />
        </Button>
      </div>
    </div>
  );
}
