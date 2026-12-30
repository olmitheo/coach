import { Check, X } from "lucide-react";
import { dateLongue, joursDeLaSemaine } from "@/lib/calculs/dates";
import { JOURS } from "@/lib/calculs/reglages";
import { seanceRealisee, seancesDuJour } from "@/lib/sport/bases";
import type { PlanSemaine, Seance } from "@/lib/types";

type Props = { plan: PlanSemaine; seances: Seance[]; lundi: string; jour: string; aujourdhui: string; choisir: (jour: string) => void };

/** Les sept jours. Un rond plein : séance intense. Un rond vide : une autre séance. Rien : repos. Une coche : noté. Une croix : pas faite. */
export function BandeSemaine({ plan, seances, lundi, jour, aujourdhui, choisir }: Props) {
  return (
    <div role="group" aria-label="Jours de la semaine" className="grid grid-cols-7 gap-1.5">
      {joursDeLaSemaine(lundi).map((j, i) => {
        const s = plan.jours[j];
        const intense = s?.intensite === "intense";
        const notees = seancesDuJour(seances, j);
        const Marque = !notees.length ? null : notees.some(seanceRealisee) ? Check : X;
        return (
          <button
            key={j}
            type="button"
            aria-pressed={j === jour}
            aria-current={j === aujourdhui ? "date" : undefined}
            aria-label={`${dateLongue(j)} : ${s ? s.titre : "rien de prévu"}${intense ? ", intense" : ""}${Marque ? (Marque === Check ? ", noté" : ", pas faite") : ""}`}
            onClick={() => choisir(j)}
            className="group flex min-h-18 flex-col items-center justify-center gap-1 rounded-lg border bg-card text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            <span className="text-sm text-muted-foreground group-aria-pressed:text-primary-foreground">{JOURS[i].court}</span>
            <span className="leading-none font-semibold group-aria-[current=date]:underline group-aria-[current=date]:underline-offset-4">{Number(j.slice(8))}</span>
            {Marque ? <Marque aria-hidden="true" strokeWidth={3} className="size-3" /> : <span aria-hidden="true" className={`mt-1 size-2 rounded-full border ${!s || s.type === "repos" ? "border-transparent" : intense ? "border-current bg-current" : "border-current"}`} />}
          </button>
        );
      })}
    </div>
  );
}
