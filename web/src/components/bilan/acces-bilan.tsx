import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { jourSemaine } from "@/lib/calculs/dates";

type Props = { aujourdhui: string; /** Hors ligne, quitter la page doit la recharger */ rechargement?: boolean };

/** Toute la carte ouvre le bilan */
export function AccesBilan({ aujourdhui, rechargement }: Props) {
  const Lien = rechargement ? "a" : Link;
  return (
    <Lien href="/bilan" className="flex min-h-11 items-center justify-between gap-3 rounded-carte bg-card p-carte text-base font-semibold shadow-carte">
      {jourSemaine(aujourdhui) === 6 ? "Ton bilan de la semaine est prêt" : "Bilan de la semaine en cours"}
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </Lien>
  );
}
