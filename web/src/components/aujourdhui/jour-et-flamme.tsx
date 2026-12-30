import Link from "next/link";
import type { LienCarte } from "@/components/carte";
import { Icone } from "@/components/icone";
import { dateLongue } from "@/lib/calculs/dates";
import type { Flamme } from "@/lib/types";

/** « Mercredi 30 décembre », et les jours d'affilée */
export function JourEtFlamme({ aujourdhui, flamme, lien }: { aujourdhui: string; flamme: Flamme; lien: LienCarte }) {
  const Lien = lien.rechargement ? "a" : Link;
  return (
    <div className="-mt-5 flex min-h-11 items-center justify-between gap-3">
      <p className="text-base text-muted-foreground">{dateLongue(aujourdhui)}</p>
      <Lien href={lien.href} aria-label={`Flamme : ${flamme.serie} jour${flamme.serie > 1 ? "s" : ""} d’affilée`} className="flex h-11 shrink-0 items-center gap-1 rounded-md pl-3 text-base font-semibold">
        <Icone nom="flamme" /> {flamme.serie}
      </Lien>
    </div>
  );
}
