import { Carte } from "@/components/carte";
import { Icone } from "@/components/icone";
import { JOKERS_MAXIMUM } from "@/lib/calculs/flamme";
import type { Flamme } from "@/lib/types";

const jours = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;

export function CarteFlamme({ flamme: f }: { flamme: Flamme }) {
  return (
    <Carte titre="Ta flamme">
      <p className="flex items-center gap-2 text-xl font-semibold">
        <Icone nom="flamme" /> {jours(f.serie)}
      </p>
      <p className="text-base text-muted-foreground">
        Record : {jours(f.record)} · Jokers : {f.jokers} sur {JOKERS_MAXIMUM}
      </p>
      <p className="text-base text-muted-foreground">
        +1 chaque jour où tu ouvres l’appli.
        {f.jokers < JOKERS_MAXIMUM && ` Prochain joker dans ${jours(7 - (f.serie % 7))}.`} Un joker protège ta flamme si tu oublies un jour.
      </p>
    </Carte>
  );
}
