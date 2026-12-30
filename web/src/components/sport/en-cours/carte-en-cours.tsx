import { Carte } from "@/components/carte";
import { Button } from "@/components/ui/button";
import { dateLongue } from "@/lib/calculs/dates";
import type { SeanceEnCours } from "@/lib/types";

/** Une séance commencée un autre jour que celui affiché, et jamais finie */
export function CarteEnCours({ enCours, reprendre }: { enCours: SeanceEnCours; reprendre: () => void }) {
  return (
    <Carte titre="Séance en cours">
      <p className="text-base">{enCours.donnees.titre}, {dateLongue(enCours.donnees.date).toLowerCase()}</p>
      <Button variant="outline" onClick={reprendre}>Reprendre</Button>
    </Carte>
  );
}
