import { useState } from "react";
import { Champ } from "@/components/champ";
import { ChoixGrille } from "@/components/choix-grille";
import { ChoixSegments } from "@/components/choix-segments";
import { TYPES_REELS } from "@/lib/sport/bases";
import { AVEC_DISTANCE } from "@/lib/sport/saisies";

const TYPES = Object.fromEntries(Object.entries(TYPES_REELS).map(([id, t]) => [id, t?.nom ?? id]));

/** Une séance différente de celle prévue, ou en plus */
export function ChampsAutre() {
  const [type, setType] = useState("footing");
  return (
    <>
      <div onChange={(e) => setType((e.target as HTMLInputElement).value)}>
        <ChoixGrille nom="type" legende="Type de séance" options={TYPES} valeur={type} />
      </div>
      {type === "muscu" && <ChoixSegments nom="zone" legende="Zone travaillée" options={{ haut: "Haut", bas: "Bas", complet: "Tout" }} valeur="complet" />}
      <Champ nom="duree" libelle="Durée" unite="min" inputMode="numeric" autoComplete="off" placeholder="45" />
      {AVEC_DISTANCE.includes(type) && (
        <>
          <Champ nom="distance" libelle="Distance" facultatif unite="km" inputMode="decimal" autoComplete="off" placeholder="8,2" />
          <Champ nom="allure" libelle="Allure" facultatif unite="/ km" autoComplete="off" placeholder="5:30" />
        </>
      )}
    </>
  );
}
