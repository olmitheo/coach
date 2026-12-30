import { Carte } from "@/components/carte";
import { LigneValeur } from "@/components/ligne-valeur";
import type { Bilan } from "@/lib/calculs/bilan";
import { fmt } from "@/lib/calculs/nombres";
import { phraseKcal } from "@/lib/calculs/textes-bilan";

/** ancienne : une semaine finie, comparée à l'objectif d'aujourd'hui */
export function RepasSemaine({ bilan: b, ancienne }: { bilan: Bilan; ancienne: boolean }) {
  const phrase = phraseKcal(b);
  return (
    <Carte titre="Repas">
      <dl>
        <LigneValeur nom="Jours bien remplis" valeur={b.joursFinis ? `${b.joursRemplis} sur ${b.joursFinis}` : "–"} />
        <LigneValeur nom="Moyenne mangée" valeur={b.kcalMoyennes !== null ? `${fmt(b.kcalMoyennes)} kcal` : "–"} />
        <LigneValeur nom={ancienne ? "Objectif actuel" : "Objectif"} valeur={`${fmt(b.plan.cible)} kcal`} />
      </dl>
      {phrase && <p className="text-base">{phrase}</p>}
      <p className="text-base text-muted-foreground">On compte les jours finis, avec au moins 2 repas notés.</p>
    </Carte>
  );
}
