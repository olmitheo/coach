import { useState } from "react";
import { FormulairePanneau } from "@/components/formulaire-panneau";
import { Panneau } from "@/components/panneau";
import { ChampsAutre } from "@/components/sport/noter/champs-autre";
import { ChampsCharges } from "@/components/sport/noter/champs-charges";
import { ChampsCourse } from "@/components/sport/noter/champs-course";
import { ChampsFin } from "@/components/sport/noter/champs-fin";
import { ChampsTest } from "@/components/sport/noter/champs-test";
import { ResultatSeance } from "@/components/sport/noter/resultat-seance";
import type { Adaptation } from "@/lib/sport/adaptation";
import type { SeanceNotee } from "@/lib/sport/noter";
import { champsTest, exercicesACharger, lireAutre, lireCharges, lireCourse, lireFaite, lireTest, type Lecture } from "@/lib/sport/saisies";
import type { DonneesSport, Seance, SeancePrevue } from "@/lib/types";

export type EtapeNoter = { vue: "faite" | "course" | "test" | "autre" | "ajouter" } | { vue: "charges"; seance: Seance } | { vue: "resultat"; resultat: SeanceNotee };
type Props = {
  etape: EtapeNoter; d: DonneesSport; adapt: Adaptation; prevu: SeancePrevue | undefined; jour: string; attente: boolean; erreur?: string;
  noter: (donnees: Omit<Seance, "id" | "noteeLe">) => void;
  noterCharges: (s: Seance, charges: NonNullable<Seance["charges"]>) => void;
  fermer: () => void;
};
const TITRES = { faite: "Séance faite", course: "Ma séance", test: "Tes résultats", autre: "Ce que tu as fait", ajouter: "Ajouter une séance", charges: "Tes charges" };

/** Noter une séance. Le même panneau pour tous les cas : ses champs, le ressenti, puis ce que ça change. */
export function PanneauNoter({ etape, d, adapt, prevu, jour, attente, erreur, noter, noterCharges, fermer }: Props) {
  const [refus, setRefus] = useState<string>();
  if (etape.vue === "resultat") {
    const { seance, changements } = etape.resultat;
    const titre = seance.records ? (seance.records.length > 1 ? "Nouveaux records !" : "Nouveau record !") : changements.length ? "Semaine réorganisée" : "C’est noté";
    return <Panneau titre={titre} fermer={fermer}><ResultatSeance resultat={etape.resultat} fermer={fermer} /></Panneau>;
  }

  const { vue } = etape;
  const champs = vue === "test" && prevu ? champsTest(d, prevu) : [];
  const exercices = etape.vue === "charges" ? exercicesACharger(d, etape.seance, prevu, adapt) : [];
  function lire(t: Record<string, string>): Lecture {
    if (vue === "autre") return lireAutre(t, jour, "autre", prevu);
    if (vue === "ajouter" || !prevu) return lireAutre(t, jour, "ajoutee", undefined);
    return vue === "test" ? lireTest(t, jour, prevu, champs) : vue === "course" ? lireCourse(t, jour, prevu) : lireFaite(t, jour, prevu);
  }
  function enregistrer(formulaire: FormData) {
    const t = Object.fromEntries([...formulaire].map(([nom, v]) => [nom, String(v)]));
    if (etape.vue === "charges") {
      const lu = lireCharges(t, exercices);
      setRefus(lu.erreur);
      if (lu.donnees) noterCharges(etape.seance, lu.donnees);
      return;
    }
    const lu = lire(t);
    setRefus(lu.erreur);
    if (lu.donnees) noter(lu.donnees);
  }

  return (
    <Panneau titre={TITRES[vue]} fermer={fermer}>
      {prevu && vue !== "ajouter" && vue !== "charges" && <p className="text-base text-muted-foreground">Prévu : {prevu.titre}{prevu.duree ? `, ${prevu.duree} min` : ""}</p>}
      <FormulairePanneau attente={attente} erreur={refus ?? erreur} enregistrer={enregistrer}>
        {vue === "course" && prevu && <ChampsCourse prevu={prevu} />}
        {vue === "test" && <ChampsTest footing={!!prevu?.footing} champs={champs} />}
        {(vue === "autre" || vue === "ajouter") && <ChampsAutre />}
        {vue === "charges" ? <ChampsCharges exercices={exercices} /> : <ChampsFin />}
      </FormulairePanneau>
    </Panneau>
  );
}
