import { BarreAvancee } from "@/components/barre-avancee";
import type { compteARebours } from "@/lib/calculs/rebours";
import { dateAvecAnnee } from "@/lib/calculs/detail";
import { fmt } from "@/lib/calculs/nombres";

export type Rebours = NonNullable<ReturnType<typeof compteARebours>>;

/** Du départ au poids visé : la barre, la semaine et la date estimée */
export function CheminObjectif({ rebours: c }: { rebours: Extract<Rebours, { atteint: false }> }) {
  return (
    <div className="flex flex-col gap-2 text-base text-muted-foreground">
      <BarreAvancee pourcent={Math.round(c.fait * 100)} libelle="de l’objectif" />
      <p className="flex flex-wrap justify-between gap-x-4">
        <span>Départ {fmt(c.debut.kg, 1)} kg</span>
        <span>Semaine {c.semaine} sur {c.totalSemaines}</span>
      </p>
      {c.dateFin && <p>À ce rythme, atteint vers le {dateAvecAnnee(c.dateFin)}</p>}
    </div>
  );
}
