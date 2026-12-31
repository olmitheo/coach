import { Button } from "@/components/ui/button";
import type { Deroule } from "@/lib/donnees/use-seance";
import { fmt } from "@/lib/calculs/nombres";

/** Récupération Whoop basse : alléger la séance d'aujourd'hui, ou revenir à la normale. Un choix, jamais imposé. */
export function VersionSeance({ deroule: { version, attente } }: { deroule: Deroule }) {
  if (!version) return null;
  const { choix, recuperation, changer } = version;
  return (
    <div className="relative z-10 flex flex-col gap-2">
      {choix === "legere" && <p className="text-base text-muted-foreground">Récupération basse ce matin ({fmt(recuperation ?? 0)} %). Tu peux alléger la séance.</p>}
      <Button variant="outline" disabled={attente} onClick={changer}>{choix === "legere" ? "Version légère" : "Revenir à la séance normale"}</Button>
    </div>
  );
}
