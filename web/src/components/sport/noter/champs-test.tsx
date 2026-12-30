import { Champ } from "@/components/champ";
import type { ChampTest } from "@/lib/sport/saisies";

/** Les résultats de la séance test */
export function ChampsTest({ footing, champs }: { footing: boolean; champs: ChampTest[] }) {
  return (
    <>
      <p className="text-base text-muted-foreground">Ils fixent ton point de départ. Laisse vide ce que tu n’as pas fait.</p>
      {footing && <Champ nom="distance" libelle="Distance en 20 minutes" unite="km" inputMode="decimal" autoComplete="off" placeholder="3,8" />}
      {champs.map((c) => <Champ key={c.champ} nom={c.champ} libelle={c.nom} aide={c.aide} unite={c.unite} inputMode="decimal" autoComplete="off" />)}
    </>
  );
}
