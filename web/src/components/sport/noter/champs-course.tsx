import { useState } from "react";
import { Champ } from "@/components/champ";
import { ChoixSegments } from "@/components/choix-segments";
import { typeCardio } from "@/lib/sport/saisies";
import type { SeancePrevue } from "@/lib/types";

/** Course, vélo ou rameur : seule la durée est demandée */
export function ChampsCourse({ prevu }: { prevu: SeancePrevue }) {
  const course = ["footing", "fractionne"].includes(typeCardio(prevu));
  const [mesure, setMesure] = useState(course ? "allure" : "vitesse");
  return (
    <>
      <Champ nom="duree" libelle="Durée" unite="min" inputMode="numeric" autoComplete="off" defaultValue={prevu.duree} />
      <Champ nom="distance" libelle="Distance" facultatif unite="km" inputMode="decimal" autoComplete="off" placeholder={course ? "6,5" : "20"} />
      <div className="flex flex-col gap-3" onChange={(e) => (e.target as HTMLInputElement).name === "mesure" && setMesure((e.target as HTMLInputElement).value)}>
        <ChoixSegments nom="mesure" legende="Allure moyenne" options={{ allure: "min / km", vitesse: "km/h" }} valeur={mesure} />
        <Champ nom="allure" libelle="Valeur" facultatif aide="Laisse vide : elle est calculée avec la distance." autoComplete="off" placeholder={mesure === "allure" ? "5:30" : course ? "12" : "25"} />
      </div>
      {/fractionne/.test(prevu.sorte ?? "") && <ChoixSegments nom="tenues" legende="As-tu tenu toutes les répétitions ?" options={{ oui: "Oui", non: "Non" }} />}
    </>
  );
}
