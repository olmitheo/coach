import { useState } from "react";
import { Carte } from "@/components/carte";
import { ChoixPeriode } from "@/components/suivi/choix-periode";
import { CourbePoids } from "@/components/suivi/courbe-poids";
import { evolutionPoids } from "@/lib/calculs/courbe";
import { ajouterJours } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { poidsMoyen7j } from "@/lib/calculs/poids";
import type { Pesee, Profil } from "@/lib/types";

export function CartePoids({ profil, pesees, aujourdhui }: { profil: Profil; pesees: Pesee[]; aujourdhui: string }) {
  const [jours, setJours] = useState(28);
  const debut = ajouterJours(aujourdhui, -(jours - 1));
  const moyenne = poidsMoyen7j(pesees, aujourdhui);
  const evolution = evolutionPoids(pesees, debut, aujourdhui);

  return (
    <Carte titre="Poids moyen sur 7 jours">
      <div className="flex flex-col gap-2">
        <p className="text-4xl leading-none font-semibold tracking-tight">
          {moyenne === null ? "–" : fmt(moyenne, 1)} <span className="text-base font-normal text-muted-foreground">kg</span>
        </p>
        {evolution && <p className="text-base text-muted-foreground">{evolution}</p>}
      </div>
      <CourbePoids profil={profil} pesees={pesees} debut={debut} fin={aujourdhui} />
      <ChoixPeriode jours={jours} choisir={setJours} />
    </Carte>
  );
}
