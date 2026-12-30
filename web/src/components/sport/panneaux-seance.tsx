import { Confirmation } from "@/components/confirmation";
import { PanneauFin } from "@/components/sport/en-cours/panneau-fin";
import { PanneauSeance } from "@/components/sport/en-cours/panneau-seance";
import { SeancePartie } from "@/components/sport/en-cours/partie";
import { PanneauNoter } from "@/components/sport/noter/panneau-noter";
import type { Deroule } from "@/lib/donnees/use-seance";
import type { Adaptation } from "@/lib/sport/adaptation";
import { changerCharges } from "@/lib/sport/noter";
import { demandeFermer } from "@/lib/sport/seance-en-cours";
import type { DonneesSport } from "@/lib/types";

type Props = { compte: string; d: DonneesSport; adapt: Adaptation; jour: string; deroule: Deroule };

/** Les panneaux d'une séance : la faire, la finir, la noter */
export function PanneauxSeance({ compte, d, adapt, jour, deroule }: Props) {
  const { seance, enCours, etape, avancer, reculer, fermer, noter, enregistrer, carnet, attente, erreur } = deroule;
  return (
    <>
      {deroule.aRemplacer && enCours && (
        <Confirmation
          titre="Remplacer la séance en cours ?" texte={`« ${enCours.donnees.titre} » n’est pas terminée. Ce qui y est coché sera perdu.`} oui="Remplacer" non="La garder"
          confirmer={deroule.demarrer} annuler={deroule.garder}
        />
      )}
      {etape?.vue === "seance" && (enCours ? (
        <PanneauSeance
          key={enCours.id} compte={compte} enCours={enCours} fermer={fermer} terminer={() => avancer({ vue: "fin", enCours })}
          abandonner={() => void enregistrer([demandeFermer(enCours.id)], "")}
        />
      ) : <SeancePartie fermer={fermer} />)}
      {etape?.vue === "fin" && <PanneauFin enCours={etape.enCours} attente={attente} erreur={erreur} noter={(v) => noter(v, etape.enCours)} retour={reculer} fermer={fermer} />}
      {etape && etape.vue !== "seance" && etape.vue !== "fin" && (
        <PanneauNoter
          key={etape.vue} etape={etape} d={d} adapt={adapt} prevu={seance} jour={jour} attente={attente} erreur={erreur} noter={noter} fermer={fermer}
          noterCharges={(s, charges) => void enregistrer(changerCharges(carnet, s, charges, new Date()), "", fermer)}
        />
      )}
    </>
  );
}
