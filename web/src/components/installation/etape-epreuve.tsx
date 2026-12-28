import { Champ } from "@/components/champ";
import { ChoixSport } from "@/components/choix-sport";
import { fmt } from "@/lib/calculs/nombres";
import type { Brouillon } from "@/lib/calculs/questions";

export function EtapeEpreuve({ brouillon, aujourdhui }: { brouillon: Brouillon; aujourdhui: string }) {
  const e = brouillon.epreuve;
  const evenement = brouillon.objectif === "evenement";
  return (
    <>
      <ChoixSport nom="epreuveSport" libelle="Sport" valeur={e?.sport} />
      {e?.sport === "Autre" && (
        <Champ nom="epreuveAutre" libelle="Quel sport ?" maxLength={40} defaultValue={e.sportAutre} placeholder="ex. Aviron" />
      )}
      <Champ nom="but" libelle="Objectif précis" maxLength={80} defaultValue={e?.but} placeholder={evenement ? "ex. Finir mon premier semi-marathon" : "ex. Courir plus vite sur 10 km"} />
      <Champ nom="distance" libelle="Distance" facultatif unite="km" inputMode="decimal" autoComplete="off" defaultValue={e?.distance != null ? fmt(e.distance, e.distance % 1 ? 1 : 0) : ""} placeholder="ex. 21,1" />
      <Champ nom="dateEpreuve" libelle="Date" facultatif={!evenement} type="date" min={aujourdhui} defaultValue={e?.date} />
      <Champ nom="temps" libelle="Temps visé" facultatif maxLength={20} defaultValue={e?.temps} placeholder="ex. 1 h 50" />
    </>
  );
}
