import { AlertesPlan } from "@/components/alertes-plan";
import { Champ } from "@/components/champ";
import { ChoixListe } from "@/components/choix-liste";
import { calculerPlan } from "@/lib/calculs/calories";
import { dateAvecAnnee } from "@/lib/calculs/detail";
import { avecMesureWhoop } from "@/lib/calculs/installation";
import { fmt } from "@/lib/calculs/nombres";
import { profilCalculable, type Brouillon } from "@/lib/calculs/questions";
import { KCAL_PAR_KG, OBJECTIFS, RYTHMES } from "@/lib/calculs/reglages";
import type { LigneWhoop } from "@/lib/types";

type Props = { brouillon: Brouillon; poids: number; whoop: LigneWhoop[]; aujourdhui: string };

export function EtapePoids({ brouillon: b, poids, whoop, aujourdhui }: Props) {
  const prise = OBJECTIFS[b.objectif].ajustement === "surplus";
  const rythmes = Object.fromEntries(Object.entries(RYTHMES).map(([id, r]) => [id, {
    nom: r.nom,
    detail: `${r.detail} · ${prise
      ? `+${r.surplus} kcal par jour`
      : `−${r.deficit} kcal par jour, environ ${fmt((r.deficit * 7) / KCAL_PAR_KG, 2)} kg par semaine`}`,
  }]));
  const plan = b.poidsVise && profilCalculable(b) ? calculerPlan(avecMesureWhoop(b, whoop, aujourdhui), poids, aujourdhui) : null;

  return (
    <>
      <p className="text-[15px] text-muted-foreground">Poids actuel : {fmt(poids, 1)} kg</p>
      <Champ nom="poidsVise" libelle="Poids visé" unite="kg" inputMode="decimal" autoComplete="off" defaultValue={b.poidsVise != null ? fmt(b.poidsVise, 1) : ""} />
      <ChoixListe nom="rythme" legende="À quel rythme ?" options={rythmes} valeur={b.rythme} />
      <div aria-live="polite" className="flex flex-col gap-3 empty:hidden">
        {plan?.dateFin && (
          <p className="text-[15px]">
            Objectif atteint vers le {dateAvecAnnee(plan.dateFin)}, en {plan.semaines} semaines environ, avec {fmt(plan.cible)} kcal par jour.
          </p>
        )}
        {plan && <AlertesPlan alertes={plan.alertes} />}
      </div>
    </>
  );
}
