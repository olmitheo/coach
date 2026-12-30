import { Carte, type LienCarte } from "@/components/carte";
import { CourbePoids } from "@/components/suivi/courbe-poids";
import { ajouterJours } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { poidsMoyen7j } from "@/lib/calculs/poids";
import type { Pesee, Profil } from "@/lib/types";

/** La courbe des 4 dernières semaines */
export function PoidsCourt({ profil, pesees, aujourdhui, lien }: { profil: Profil; pesees: Pesee[]; aujourdhui: string; lien: LienCarte }) {
  const moyenne = poidsMoyen7j(pesees, aujourdhui);
  return (
    <Carte titre="Poids" lien={lien}>
      {moyenne !== null && (
        <p className="text-base text-muted-foreground"><strong className="text-xl font-semibold text-foreground">{fmt(moyenne, 1)} kg</strong> en moyenne sur 7 jours</p>
      )}
      <CourbePoids profil={profil} pesees={pesees} debut={ajouterJours(aujourdhui, -27)} fin={aujourdhui} />
    </Carte>
  );
}
