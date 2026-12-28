import { ChoixListe } from "@/components/choix-liste";
import { EtapeActivite } from "@/components/installation/etape-activite";
import { EtapeEpreuve } from "@/components/installation/etape-epreuve";
import { EtapePoids } from "@/components/installation/etape-poids";
import { EtapePreferences } from "@/components/installation/etape-preferences";
import { EtapeRecap } from "@/components/installation/etape-recap";
import { EtapeSeances } from "@/components/installation/etape-seances";
import { EtapeToi } from "@/components/installation/etape-toi";
import { poidsActuel } from "@/lib/calculs/poids";
import type { Brouillon, Etape } from "@/lib/calculs/questions";
import { OBJECTIFS } from "@/lib/calculs/reglages";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";

type Props = { etape: Etape; brouillon: Brouillon; donnees: DonneesProfil; aujourdhui: string };

export function ContenuEtape({ etape, brouillon: b, donnees, aujourdhui }: Props) {
  // Un nouveau compte se base sur le poids tapé, un ancien sur ses pesées
  const poids = donnees.profil
    ? poidsActuel(donnees.profil, donnees.pesees, aujourdhui)
    : { kg: b.poids ?? 0, source: "poids actuel" };

  switch (etape) {
    case "objectif": return <ChoixListe nom="objectif" legende="Ton objectif" legendeCachee options={OBJECTIFS} valeur={b.objectif} />;
    case "epreuve": return <EtapeEpreuve brouillon={b} aujourdhui={aujourdhui} />;
    case "profil": return <EtapeToi brouillon={b} nouveau={!donnees.profil} />;
    case "activite": return <EtapeActivite brouillon={b} />;
    case "poids": return <EtapePoids brouillon={b} poids={poids.kg} whoop={donnees.whoop} aujourdhui={aujourdhui} />;
    case "seances": return <EtapeSeances jours={b.jours ?? []} />;
    case "preferences": return <EtapePreferences brouillon={b} />;
    case "recap": return <EtapeRecap brouillon={b} poids={poids} whoop={donnees.whoop} aujourdhui={aujourdhui} />;
  }
}
