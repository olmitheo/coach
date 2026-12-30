import { Carte } from "@/components/carte";
import { Pli } from "@/components/pli";
import type { Adaptation } from "@/lib/sport/adaptation";
import { exercicesAffiches } from "@/lib/sport/affichage";
import type { DonneesSport, SeancePrevue } from "@/lib/types";

const pluriel = (n: number) => (n > 1 ? "s" : "");

/** Les exercices de la séance. Toucher un exercice ouvre ses consignes. */
export function ListeExercices({ d, adapt, seance, jour }: { d: DonneesSport; adapt: Adaptation; seance: SeancePrevue; jour: string }) {
  const { exercices, douloureux, retires } = exercicesAffiches(d, seance, jour, adapt);
  return (
    <Carte titre={exercices.length > 1 ? `${exercices.length} exercices` : "Exercice"}>
      {exercices.length > 0 && (
        <ul className="-my-2 flex flex-col">
          {exercices.map((e) => (
            <li key={`${jour}|${e.id}`} className="border-b py-2 last:border-b-0">
              <Pli titre={e.nom} apercu={e.prescription}>
                {e.remplace && <p className="text-base text-muted-foreground">{e.remplace}</p>}
                <p className="text-base">{e.execution}</p>
                <p className="text-base text-muted-foreground">Muscles : {e.muscles.charAt(0).toLowerCase() + e.muscles.slice(1)}</p>
                {e.conseilCharge && <p className="text-base text-muted-foreground">{e.conseilCharge}</p>}
              </Pli>
              {e.consigne && <p className="pb-1 text-base font-medium">{e.consigne}</p>}
            </li>
          ))}
        </ul>
      )}
      {douloureux > 0 && <p className="text-base text-muted-foreground">{douloureux} exercice{pluriel(douloureux)} retiré{pluriel(douloureux)} à cause de la douleur notée.</p>}
      {retires > 0 && <p className="text-base text-muted-foreground">{retires} exercice{pluriel(retires)} retiré{pluriel(retires)} : bloqué{pluriel(retires)} et sans remplaçant possible.</p>}
    </Carte>
  );
}
