import { MesureWhoop } from "@/components/aujourdhui/mesure-whoop";
import { Carte, type LienCarte } from "@/components/carte";
import { fmt } from "@/lib/calculs/nombres";
import { couleurRecup, EFFORT_MAXIMUM, effortDu, recuperationDu, sommeilDu, texteMinutes } from "@/lib/sport/whoop";
import type { LigneWhoop } from "@/lib/types";

/** La récupération du matin et l'effort du jour, mesurés par Whoop */
export function RecuperationEffort({ lignes, aujourdhui, lien }: { lignes: LigneWhoop[]; aujourdhui: string; lien: LienCarte }) {
  const recup = recuperationDu(lignes, aujourdhui);
  const sommeil = sommeilDu(lignes, aujourdhui);
  const effort = effortDu(lignes, aujourdhui);
  return (
    <Carte titre="Récupération et effort" lien={lien}>
      <div className="grid grid-cols-2 gap-5">
        <MesureWhoop
          valeur={recup && `${fmt(recup.score)} %`} pourcent={recup?.score ?? 0} libelle="de récupération"
          detail={recup ? `Récupération ${couleurRecup(recup.score)}` : "Récupération pas encore reçue"}
        />
        <MesureWhoop
          valeur={effort === null ? null : fmt(effort, 1)} pourcent={Math.round(((effort ?? 0) / EFFORT_MAXIMUM) * 100)} libelle="de l’effort maximum"
          detail={effort === null ? "Effort pas encore reçu" : `Effort, sur ${EFFORT_MAXIMUM}`}
        />
      </div>
      {sommeil && <p className="text-base text-muted-foreground">{texteMinutes(sommeil.minutes)} de sommeil</p>}
    </Carte>
  );
}
