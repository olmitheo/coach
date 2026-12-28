"use client";

import { AvanceeObjectif } from "@/components/suivi/avancee-objectif";
import { CarteFlamme } from "@/components/suivi/carte-flamme";
import { CartePoids } from "@/components/suivi/carte-poids";
import { DernieresPesees } from "@/components/suivi/dernieres-pesees";
import { FormulairePesee } from "@/components/suivi/formulaire-pesee";
import { useAujourdhui } from "@/lib/aujourdhui";
import { donneesDuJour } from "@/lib/calculs/jour";
import type { Flamme, Pesee, Profil } from "@/lib/types";

type Props = { compte: string; profil: Profil; pesees: Pesee[]; flamme: Flamme | null };

export function Suivi({ compte, ...donnees }: Props) {
  const aujourdhui = useAujourdhui();
  if (!aujourdhui) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const { profil, pesees, flamme } = donneesDuJour(donnees, aujourdhui);
  return (
    <div className="flex flex-col gap-ecran">
      <CartePoids profil={profil} pesees={pesees} aujourdhui={aujourdhui} />
      <FormulairePesee key={aujourdhui} compte={compte} pesees={pesees} aujourdhui={aujourdhui} />
      <DernieresPesees compte={compte} pesees={pesees} />
      <AvanceeObjectif profil={profil} pesees={pesees} aujourdhui={aujourdhui} />
      <CarteFlamme flamme={flamme} />
    </div>
  );
}
