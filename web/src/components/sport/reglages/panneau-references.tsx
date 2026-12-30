import { useState } from "react";
import { ApercuReferences } from "@/components/sport/reglages/apercu-references";
import { ChampsReferences } from "@/components/sport/reglages/champs-references";
import { FormulaireReglage } from "@/components/sport/reglages/formulaire-reglage";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { demandesReferences, lireReferences, textesReferences, type TextesReferences } from "@/lib/sport/reglages";
import type { LigneReference } from "@/lib/sport/ranger-sport";
import type { DonneesSport, NiveauSport } from "@/lib/types";

type Props = { compte: string; d: DonneesSport; lignes: LigneReference[]; niveau: NiveauSport; aujourdhui: string; fini: (change: boolean) => void };

const enTextes = (champs: FormData) => Object.fromEntries([...champs].map(([nom, v]) => [nom, String(v)]));

/** Les références marchent sans réseau : elles passent par la file, jamais par le profil */
export function PanneauReferences({ compte, d, lignes, niveau, aujourdhui, fini }: Props) {
  const { attente, message, enregistrer } = useEnregistrer(compte);
  const [avant] = useState(() => textesReferences(d));
  const [textes, setTextes] = useState<TextesReferences>(avant);
  const [erreur, setErreur] = useState<string>();

  function valider(champs: FormData) {
    const apres = enTextes(champs);
    const lu = lireReferences(apres);
    setErreur(lu.erreur ?? undefined);
    if (lu.erreur) return;
    const demandes = demandesReferences(avant, apres, lignes, aujourdhui);
    if (demandes.length) void enregistrer(demandes, "", () => fini(true));
    else fini(false);
  }

  return (
    <FormulaireReglage attente={attente} erreur={erreur ?? message.erreur} enregistrer={valider} changer={(champs) => {
      setErreur(undefined);
      setTextes(enTextes(champs));
    }}>
      <ChampsReferences textes={avant} />
      <ApercuReferences textes={textes} niveau={niveau} />
    </FormulaireReglage>
  );
}
