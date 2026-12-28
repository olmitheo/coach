import { useState } from "react";
import { Champ } from "@/components/champ";
import { ChoixListe } from "@/components/choix-liste";
import { ChoixSegments } from "@/components/choix-segments";
import { ChoixSport } from "@/components/choix-sport";
import type { Brouillon } from "@/lib/calculs/questions";
import { INTENSITES, SPORTS, TRAVAILS } from "@/lib/calculs/reglages";

const FREQUENCES = Object.fromEntries(Object.entries(SPORTS).filter(([id]) => id !== "0"));

export function EtapeActivite({ brouillon: b }: { brouillon: Brouillon }) {
  const [pratique, setPratique] = useState(b.sport ? (b.sport === "0" ? "non" : "oui") : null);
  return (
    <>
      <ChoixListe nom="travail" legende="Ton travail ou tes études" options={TRAVAILS} valeur={b.travail} />
      <div onChange={(e) => setPratique((e.target as HTMLInputElement).value)}>
        <ChoixSegments nom="pratique" legende="Pratiques-tu un sport ?" options={{ oui: "Oui", non: "Non" }} valeur={pratique} />
      </div>
      {pratique === "oui" && (
        <>
          <ChoixSport nom="sportNom" libelle="Lequel ?" valeur={b.sportNom} />
          {b.sportNom === "Autre" && (
            <>
              <Champ nom="sportAutre" libelle="Quel sport ?" maxLength={40} defaultValue={b.sportAutre ?? ""} placeholder="ex. Aviron" />
              <ChoixListe nom="intensite" legende="Quelle intensité ?" options={INTENSITES} valeur={b.intensite} />
            </>
          )}
          <ChoixListe nom="sport" legende="Combien de fois par semaine ?" options={FREQUENCES} valeur={b.sport} />
        </>
      )}
      <Champ
        nom="depenseBracelet"
        libelle="Ta dépense moyenne par jour"
        facultatif
        unite="kcal"
        inputMode="numeric"
        autoComplete="off"
        defaultValue={b.depenseBracelet ?? ""}
        placeholder="ex. 2 400"
        aide="Si tu as un bracelet ou une montre, indique la dépense totale moyenne d’une journée, pas seulement l’activité. Elle remplacera la formule. Laisse vide sinon."
      />
    </>
  );
}
