import { useState } from "react";
import { ChoixGrille } from "@/components/choix-grille";
import { ChoixSegments } from "@/components/choix-segments";
import { RESSENTIS } from "@/lib/sport/bases";
import { ZONES_DOULEUR } from "@/lib/sport/douleurs";

const ZONES = Object.fromEntries(Object.entries(ZONES_DOULEUR).map(([id, z]) => [id, z?.nom ?? id]));

/** Le ressenti et la douleur, facultatifs, à la fin de chaque séance notée */
export function ChampsFin() {
  const [mal, setMal] = useState(false);
  return (
    <>
      <ChoixSegments nom="ressenti" legende="Ressenti (facultatif)" options={RESSENTIS} />
      <div className="flex flex-col gap-bloc">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
          <input type="checkbox" name="mal" checked={mal} onChange={(e) => setMal(e.target.checked)} className="size-6 shrink-0 accent-primary" />
          J’ai eu mal quelque part
        </label>
        {mal && <ChoixGrille nom="zoneMal" legende="Où ?" options={ZONES} />}
      </div>
    </>
  );
}
