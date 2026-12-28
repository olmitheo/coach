import { Champ } from "@/components/champ";
import { ChoixSegments } from "@/components/choix-segments";
import { fmt } from "@/lib/calculs/nombres";
import type { Brouillon } from "@/lib/calculs/questions";

export function EtapeToi({ brouillon: b, nouveau }: { brouillon: Brouillon; nouveau: boolean }) {
  return (
    <>
      <ChoixSegments nom="sexe" legende="Sexe" options={{ homme: "Homme", femme: "Femme" }} valeur={b.sexe} />
      <div className="grid grid-cols-2 gap-3">
        <Champ nom="age" libelle="Âge" unite="ans" inputMode="numeric" autoComplete="off" defaultValue={b.age ?? ""} />
        <Champ nom="taille" libelle="Taille" unite="cm" inputMode="numeric" autoComplete="off" defaultValue={b.taille ?? ""} />
      </div>
      <Champ nom="poids" libelle={nouveau ? "Poids actuel" : "Poids de départ"} unite="kg" inputMode="decimal" autoComplete="off" defaultValue={b.poids != null ? fmt(b.poids, 1) : ""} />
    </>
  );
}
