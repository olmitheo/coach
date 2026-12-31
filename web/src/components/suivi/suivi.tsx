"use client";

import { AccesBilan } from "@/components/bilan/acces-bilan";
import { AvanceeObjectif } from "@/components/suivi/avancee-objectif";
import { CarteFlamme } from "@/components/suivi/carte-flamme";
import { CartePoids } from "@/components/suivi/carte-poids";
import { DernieresPesees } from "@/components/suivi/dernieres-pesees";
import { FormulairePesee } from "@/components/suivi/formulaire-pesee";
import { SommeilRecuperation } from "@/components/suivi/sommeil-recuperation";
import { CarteRemarques } from "@/components/suivi/carte-remarques";
import { MesRecords } from "@/components/suivi/mes-records";
import { useAujourdhui } from "@/lib/aujourdhui";
import { donneesDuJour } from "@/lib/calculs/jour";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useCompte } from "@/lib/horsligne/use-compte";

/** serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Suivi({ serveur, rechargement }: { serveur?: DonneesProfil; rechargement?: boolean }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  if (!aujourdhui || !donnees?.profil) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const { compte, profil, pesees, flamme } = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
  return (
    <div className="flex flex-col gap-ecran">
      <CartePoids profil={profil} pesees={pesees} aujourdhui={aujourdhui} />
      <FormulairePesee key={aujourdhui} compte={compte} pesees={pesees} aujourdhui={aujourdhui} />
      <DernieresPesees compte={compte} pesees={pesees} />
      <AvanceeObjectif profil={profil} pesees={pesees} aujourdhui={aujourdhui} />
      {donnees.whoopEtat && <SommeilRecuperation lignes={donnees.whoop} aujourdhui={aujourdhui} />}
      <CarteRemarques compte={compte} whoopEtat={donnees.whoopEtat} aujourdhui={aujourdhui} />
      <AccesBilan aujourdhui={aujourdhui} rechargement={rechargement} />
      <MesRecords seances={donnees.sport.seances} />
      <CarteFlamme flamme={flamme} />
    </div>
  );
}
