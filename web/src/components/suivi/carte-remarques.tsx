"use client";

import { Carte } from "@/components/carte";
import { Info } from "@/components/info";
import { Pli } from "@/components/pli";
import { CalculRemarque } from "@/components/suivi/calcul-remarque";
import { dateCourte } from "@/lib/calculs/dates";
import { useRemarques } from "@/lib/donnees/use-remarques";
import type { EtatWhoop } from "@/lib/types";

/** Des liens entre sommeil, sport, repas et poids. De simples comparaisons, sans IA. */
export function CarteRemarques({ compte, whoopEtat, aujourdhui }: { compte: string; whoopEtat: EtatWhoop | null; aujourdhui: string }) {
  const r = useRemarques(compte, whoopEtat, aujourdhui);
  const [premiere, ...autres] = r?.liste ?? [];
  const sources = r && [
    `Dernier calcul : ${dateCourte(r.date)}.`,
    r.nuits > 0 && `Avec ${r.nuits} nuits et ${r.recups} récupérations Whoop${r.depuis ? ` depuis le ${dateCourte(r.depuis)}` : ""}.`,
  ].filter(Boolean).join(" ");
  return (
    <Carte titre="Ce qu’on remarque">
      <div className="flex items-start justify-between gap-3">
        <p role="status" className={premiere ? "text-base" : "text-base text-muted-foreground"}>
          {premiere ?? (r ? "Pas encore assez de données." : r === null ? "Il faut Internet pour faire ce calcul." : "Calcul en cours…")}
        </p>
        <Info titre="Ce qu’on remarque" textes={[
          "Mis à jour chaque dimanche, avec le bilan. Il faut au moins 20 jours dans chaque groupe comparé, et un écart net.",
          ...(sources ? [sources] : []),
          "Ce sont des observations sur tes données, pas des causes certaines ni des conseils médicaux.",
        ]} />
      </div>
      {autres.length > 0 && (
        <Pli titre={`Voir les autres (${autres.length})`}>
          <ul className="flex flex-col gap-3 text-base">{autres.map((t) => <li key={t}>{t}</li>)}</ul>
        </Pli>
      )}
      {!!r?.details.length && (
        <Pli titre="Détail des calculs">
          <ul className="flex flex-col">{r.details.map((d) => <CalculRemarque key={d.nom} detail={d} />)}</ul>
        </Pli>
      )}
    </Carte>
  );
}
