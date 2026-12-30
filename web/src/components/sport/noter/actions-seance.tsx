import { BoutonSeance } from "@/components/sport/noter/bouton-seance";
import { Button } from "@/components/ui/button";
import type { Deroule } from "@/lib/donnees/use-seance";
import { estCourse } from "@/lib/sport/saisies";
import type { SeancePrevue } from "@/lib/types";

/** Une séance à faire ou à noter : un bouton principal, les autres réponses en liens */
export function ActionsSeance({ prevu, deroule }: { prevu: SeancePrevue; deroule: Deroule }) {
  const { attente, avancer, noter } = deroule;
  const pasFaite = () => noter({ date: deroule.jour, statut: "pas-faite", type: prevu.type, planId: prevu.id });
  return (
    <div className="flex flex-col gap-2">
      <BoutonSeance prevu={prevu} deroule={deroule} />
      <div className="flex flex-wrap justify-center">
        {(estCourse(prevu) || deroule.commencer) && <Button variant="link" onClick={() => avancer({ vue: "faite" })}>Fait comme prévu</Button>}
        <Button variant="link" onClick={() => avancer({ vue: "autre" })}>J’ai fait autre chose</Button>
        <Button variant="link" disabled={attente} onClick={pasFaite}>Pas faite</Button>
      </div>
    </div>
  );
}
