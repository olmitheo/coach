import { useState } from "react";
import { FormulairePanneau } from "@/components/formulaire-panneau";
import { Panneau } from "@/components/panneau";
import { ChampsFin } from "@/components/sport/noter/champs-fin";
import { useEcranAllume } from "@/lib/donnees/use-ecran-allume";
import { finir, nombreCochees } from "@/lib/sport/seance-en-cours";
import { texteCochees } from "@/lib/sport/texte-reel";
import type { Seance, SeanceEnCours } from "@/lib/types";

type Props = { enCours: SeanceEnCours; attente: boolean; erreur?: string; noter: (donnees: Omit<Seance, "id" | "noteeLe">) => void; retour: () => void; fermer: () => void };

/** La fin de la séance : le ressenti, une douleur, puis elle est notée */
export function PanneauFin({ enCours, attente, erreur, noter, retour, fermer }: Props) {
  const [refus, setRefus] = useState<string>();
  useEcranAllume();
  const { donnees: b } = enCours;
  const nombre = nombreCochees(b);
  function enregistrer(formulaire: FormData) {
    const lu = finir(b, Object.fromEntries([...formulaire].map(([nom, v]) => [nom, String(v)])));
    setRefus(lu.erreur);
    if (lu.donnees) noter(lu.donnees);
  }
  return (
    <Panneau titre="Fin de la séance" retour={retour} fermer={fermer}>
      <p className="text-base text-muted-foreground">
        {nombre ? `${texteCochees(nombre, false)}.` : "Aucune série cochée : la séance sera notée comme faite."}
      </p>
      <FormulairePanneau attente={attente} erreur={refus ?? erreur} bouton="Enregistrer la séance" enregistrer={enregistrer}><ChampsFin /></FormulairePanneau>
    </Panneau>
  );
}
