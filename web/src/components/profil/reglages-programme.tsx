"use client";

import { AllergiesRefus } from "@/components/profil/allergies-refus";
import { CalculAutomatique } from "@/components/profil/calcul-automatique";
import { ModePause } from "@/components/profil/mode-pause";
import { useAujourdhui } from "@/lib/aujourdhui";
import type { Aliment, Pesee, Profil } from "@/lib/types";

type Props = { compte: string; profil: Profil; pesees: Pesee[]; perso: Aliment[]; noms: Record<string, string> };

/** Ce que l'on règle sans refaire l'installation */
export function ReglagesProgramme({ compte, profil, pesees, perso, noms }: Props) {
  const aujourdhui = useAujourdhui();
  if (!aujourdhui) return <div className="h-40 rounded-carte bg-card" aria-hidden="true" />;
  return (
    <>
      <CalculAutomatique compte={compte} profil={profil} pesees={pesees} aujourdhui={aujourdhui} />
      <AllergiesRefus compte={compte} profil={profil} perso={perso} noms={noms} />
      <ModePause compte={compte} profil={profil} aujourdhui={aujourdhui} />
    </>
  );
}
