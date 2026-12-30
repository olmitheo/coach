import { CaseChoix } from "@/components/sport/reglages/case-choix";
import { LIEUX } from "@/lib/sport/exercices";
import type { LieuId } from "@/lib/types";

export function ChampsMateriel({ lieux }: { lieux: LieuId[] }) {
  return (
    <>
      <fieldset className="rounded-carte bg-card px-carte py-2 shadow-carte">
        <legend className="sr-only">Où peux-tu t’entraîner ?</legend>
        {Object.entries(LIEUX).map(([id, l]) => <CaseChoix key={id} nom="lieux" valeur={id} libelle={l.nom} detail={l.detail} coche={lieux.includes(id as LieuId)} />)}
      </fieldset>
      <p className="text-base text-muted-foreground">Change-le quand tu veux : les exercices sont remplacés par leurs équivalents.</p>
    </>
  );
}
