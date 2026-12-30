import { Button } from "@/components/ui/button";
import { estCourse } from "@/lib/sport/saisies";
import type { SeancePrevue } from "@/lib/types";

type Props = { prevu: SeancePrevue; attente: boolean; ouvrir: (vue: "faite" | "course" | "test" | "autre") => void; pasFaite: () => void };

/** Une séance à noter : un bouton principal, les autres réponses en liens */
export function ActionsSeance({ prevu, attente, ouvrir, pasFaite }: Props) {
  const course = estCourse(prevu);
  return (
    <div className="flex flex-col gap-2">
      <Button disabled={attente} onClick={() => ouvrir(course ? "course" : prevu.type === "test" ? "test" : "faite")}>
        {course ? "Noter ma séance" : prevu.type === "test" ? "Noter mes résultats" : "Fait comme prévu"}
      </Button>
      <div className="flex flex-wrap justify-center">
        {course && <Button variant="link" onClick={() => ouvrir("faite")}>Fait comme prévu</Button>}
        <Button variant="link" onClick={() => ouvrir("autre")}>J’ai fait autre chose</Button>
        <Button variant="link" disabled={attente} onClick={pasFaite}>Pas faite</Button>
      </div>
    </div>
  );
}
