"use client";

import { MesReponses } from "@/components/mes-reponses";
import { MonPlan } from "@/components/mon-plan";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useCompte } from "@/lib/horsligne/use-compte";

/** donnees : la lecture du serveur. Sans elle, la copie du téléphone. */
export function PlanEtReponses({ donnees, lecture }: { donnees?: DonneesProfil; lecture?: boolean }) {
  const compte = useCompte(donnees);
  if (!compte?.profil) return <div className="h-72 rounded-carte bg-card" aria-hidden="true" />;
  return (
    <>
      <MonPlan profil={compte.profil} pesees={compte.pesees} />
      <MesReponses profil={compte.profil} lecture={lecture} />
    </>
  );
}
