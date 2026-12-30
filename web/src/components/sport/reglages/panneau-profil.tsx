import { useState } from "react";
import { ChampsExercices } from "@/components/sport/reglages/champs-exercices";
import { ChampsMateriel } from "@/components/sport/reglages/champs-materiel";
import { ChampsNiveaux } from "@/components/sport/reglages/champs-niveaux";
import { ChampsPreferences } from "@/components/sport/reglages/champs-preferences";
import { ChampsSeances } from "@/components/sport/reglages/champs-seances";
import { FormulaireReglage } from "@/components/sport/reglages/formulaire-reglage";
import { TYPES_PREF } from "@/lib/sport/preferences";
import { avecReglages } from "@/lib/sport/reglages";
import type { LieuId, NiveauSport, Profil, ReglagesSport } from "@/lib/types";

export type ReglageProfil = "seances" | "materiel" | "niveaux" | "preferences" | "exercices";
type Props = {
  reglage: ReglageProfil;
  profil: Profil;
  reglages: ReglagesSport;
  aujourdhui: string;
  attente: boolean;
  erreur?: string;
  changer: (changement: (p: Profil) => Profil) => void;
};

/** Un réglage gardé dans le profil. Seul son champ change, sur le profil relu juste avant. */
export function PanneauProfil({ reglage, profil, reglages, aujourdhui, attente, erreur, changer }: Props) {
  const [refus, setRefus] = useState<string>();

  function enregistrer(champs: FormData) {
    const modifier = (modif: Partial<ReglagesSport>) => changer((p) => avecReglages(p, modif, aujourdhui));
    setRefus(undefined);
    if (reglage === "seances") return modifier({ seances: Number(champs.get("seances")) });
    if (reglage === "niveaux") return modifier({ niveauMuscu: champs.get("niveauMuscu") as NiveauSport, niveauCourse: champs.get("niveauCourse") as NiveauSport });
    if (reglage === "exercices") return modifier({ exclus: champs.getAll("exclus") as string[] });
    if (reglage === "preferences")
      return changer((p) => ({ ...avecReglages(p, {}, aujourdhui), preferencesSport: Object.fromEntries(Object.keys(TYPES_PREF).map((c) => [c, champs.get(c)])) }));
    const lieux = champs.getAll("lieux") as LieuId[];
    if (lieux.length) modifier({ lieux });
    else setRefus("Choisis au moins un lieu.");
  }

  return (
    <FormulaireReglage attente={attente} erreur={refus ?? erreur} enregistrer={enregistrer}>
      {reglage === "seances" && <ChampsSeances seances={reglages.seances} />}
      {reglage === "materiel" && <ChampsMateriel lieux={reglages.lieux ?? []} />}
      {reglage === "niveaux" && <ChampsNiveaux reglages={reglages} />}
      {reglage === "preferences" && <ChampsPreferences profil={profil} />}
      {reglage === "exercices" && <ChampsExercices exclus={reglages.exclus ?? []} />}
    </FormulaireReglage>
  );
}
