"use client";

import { AlertesPlan } from "@/components/alertes-plan";
import { ChiffresPlan } from "@/components/chiffres-plan";
import { DetailCalcul } from "@/components/detail-calcul";
import { OrigineDepense } from "@/components/origine-depense";
import { Pli } from "@/components/pli";
import { useAujourdhui } from "@/lib/aujourdhui";
import { calculerPlan } from "@/lib/calculs/calories";
import { dateAvecAnnee, detailCalcul, texteRythme } from "@/lib/calculs/detail";
import { origineDepense } from "@/lib/calculs/installation";
import { fmt } from "@/lib/calculs/nombres";
import { majParcours } from "@/lib/calculs/parcours";
import { poidsActuel } from "@/lib/calculs/poids";
import type { Pesee, Profil } from "@/lib/types";

export function MonPlan({ profil: enregistre, pesees }: { profil: Profil; pesees: Pesee[] }) {
  const aujourdhui = useAujourdhui();
  if (!aujourdhui) return <div className="h-72 rounded-lg bg-card" aria-hidden="true" />;

  const { profil } = majParcours({ profil: enregistre, pesees }, aujourdhui);
  const poids = poidsActuel(profil, pesees, aujourdhui);
  const plan = calculerPlan(profil, poids.kg, aujourdhui);

  return (
    <section aria-labelledby="titre-plan" className="flex flex-col gap-4 rounded-lg bg-card p-4">
      <h2 id="titre-plan" className="text-[15px] font-semibold">
        Mon plan, par jour
      </h2>
      <ChiffresPlan plan={plan} />
      <p className="text-sm text-muted-foreground">
        {texteRythme(plan.variationParSemaine)}
        {plan.dateFin && ` · objectif vers le ${dateAvecAnnee(plan.dateFin)}`}
      </p>
      {plan.modeCalories === "pause" && (
        <p className="text-[15px]">En pause : tu manges à ta dépense.</p>
      )}
      <AlertesPlan alertes={plan.alertes} />
      <div className="border-t pt-3">
        <OrigineDepense origine={origineDepense(profil, poids.kg, aujourdhui)} />
      </div>
      <div className="border-t pt-1">
        <Pli titre="Voir le calcul" apercu={`Avec ${fmt(poids.kg, 1)} kg (${poids.source})`}>
          <DetailCalcul lignes={detailCalcul(profil, plan, aujourdhui)} />
          <p className="text-sm text-muted-foreground">
            Le plan se met à jour à chaque nouvelle pesée.
          </p>
        </Pli>
      </div>
    </section>
  );
}
