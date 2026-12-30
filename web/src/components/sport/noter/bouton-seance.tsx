import { Button } from "@/components/ui/button";
import type { Deroule } from "@/lib/donnees/use-seance";
import { estCourse } from "@/lib/sport/saisies";
import type { SeancePrevue } from "@/lib/types";

/** Le bouton principal d'une séance à faire. La muscu se fait pas à pas ; le reste se note une fois fait. */
export function BoutonSeance({ prevu, deroule }: { prevu: SeancePrevue; deroule: Deroule }) {
  const { commencer, commencee, attente, avancer } = deroule;
  const { texte, faire } = commencer ? { texte: commencee ? "Reprendre" : "Commencer", faire: commencer }
    : estCourse(prevu) ? { texte: "Noter ma séance", faire: () => avancer({ vue: "course" }) }
    : prevu.type === "test" ? { texte: "Noter mes résultats", faire: () => avancer({ vue: "test" }) }
    : { texte: "Fait comme prévu", faire: () => avancer({ vue: "faite" }) };
  return <Button disabled={attente} onClick={faire}>{texte}</Button>;
}
