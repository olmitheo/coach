import { Button } from "@/components/ui/button";
import { estCourse } from "@/lib/sport/saisies";
import type { SeancePrevue } from "@/lib/types";

type Props = {
  prevu: SeancePrevue; attente: boolean;
  /** Une séance de muscu avec des exercices : la faire pas à pas */
  commencer?: () => void;
  commencee: boolean;
  ouvrir: (vue: "faite" | "course" | "test" | "autre") => void; pasFaite: () => void;
};

/** Une séance à faire ou à noter : un bouton principal, les autres réponses en liens */
export function ActionsSeance({ prevu, attente, commencer, commencee, ouvrir, pasFaite }: Props) {
  const course = estCourse(prevu);
  const principal = commencer
    ? { texte: commencee ? "Reprendre" : "Commencer", faire: commencer }
    : course ? { texte: "Noter ma séance", faire: () => ouvrir("course") }
    : prevu.type === "test" ? { texte: "Noter mes résultats", faire: () => ouvrir("test") }
    : { texte: "Fait comme prévu", faire: () => ouvrir("faite") };
  return (
    <div className="flex flex-col gap-2">
      <Button disabled={attente} onClick={principal.faire}>{principal.texte}</Button>
      <div className="flex flex-wrap justify-center">
        {(course || commencer) && <Button variant="link" onClick={() => ouvrir("faite")}>Fait comme prévu</Button>}
        <Button variant="link" onClick={() => ouvrir("autre")}>J’ai fait autre chose</Button>
        <Button variant="link" disabled={attente} onClick={pasFaite}>Pas faite</Button>
      </div>
    </div>
  );
}
