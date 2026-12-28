import { AlertesPlan } from "@/components/alertes-plan";
import { ChiffresPlan } from "@/components/chiffres-plan";
import { LigneValeur } from "@/components/ligne-valeur";
import { OrigineDepense } from "@/components/origine-depense";
import { calculerPlan } from "@/lib/calculs/calories";
import { dateAvecAnnee, texteRythme } from "@/lib/calculs/detail";
import { avecMesureWhoop, origineDepense } from "@/lib/calculs/installation";
import { fmt } from "@/lib/calculs/nombres";
import { objectifAvecPoids } from "@/lib/calculs/poids";
import { profilCalculable, type Brouillon } from "@/lib/calculs/questions";
import { OBJECTIFS } from "@/lib/calculs/reglages";
import type { LigneWhoop } from "@/lib/types";

type Props = { brouillon: Brouillon; poids: { kg: number; source: string }; whoop: LigneWhoop[]; aujourdhui: string };

export function EtapeRecap({ brouillon, poids, whoop, aujourdhui }: Props) {
  if (!profilCalculable(brouillon)) return null;
  const profil = avecMesureWhoop(brouillon, whoop, aujourdhui);
  const plan = calculerPlan(profil, poids.kg, aujourdhui);

  return (
    <>
      <p className="text-[15px]">
        {OBJECTIFS[profil.objectif].nom}
        {objectifAvecPoids(profil) && profil.poidsVise && ` : de ${fmt(poids.kg, 1)} à ${fmt(profil.poidsVise, 1)} kg`}
      </p>
      <section className="flex flex-col gap-4 rounded-lg bg-card p-4">
        <h2 className="text-sm text-muted-foreground">Objectif par jour</h2>
        <ChiffresPlan plan={plan} />
        <div className="border-t pt-3">
          <OrigineDepense origine={origineDepense(profil, poids.kg, aujourdhui)} />
        </div>
      </section>
      <dl>
        <LigneValeur nom="Métabolisme de base" valeur={`${fmt(plan.base)} kcal`} />
        <LigneValeur nom="Rythme estimé" valeur={texteRythme(plan.variationParSemaine)} />
        {plan.dateFin && <LigneValeur nom="Objectif atteint vers" valeur={dateAvecAnnee(plan.dateFin)} />}
      </dl>
      <AlertesPlan alertes={plan.alertes} />
      <p className="text-sm text-muted-foreground">
        Si tu as un problème de santé, parles-en à un médecin avant de commencer. Jamais de repas sauté pour compenser un écart.
      </p>
      <p className="text-sm text-muted-foreground">
        Calculé avec {fmt(poids.kg, 1)} kg ({poids.source}). Le plan se met à jour à chaque nouvelle pesée.
      </p>
    </>
  );
}
