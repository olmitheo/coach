import type { DetailLien } from "@/lib/calculs/liens";
import { fmt } from "@/lib/calculs/nombres";

/** Une comparaison : les deux groupes, l'écart, et pourquoi elle est affichée ou non */
export function CalculRemarque({ detail: d }: { detail: DetailLien }) {
  const mesure = d.unite === "kg par semaine" ? "semaine" : "jour";
  const groupe = (nom: string, n: number, moyenne: number | null) => `${nom} : ${n} ${mesure}${n > 1 ? "s" : ""}${moyenne === null ? "" : `, moyenne ${fmt(moyenne, 1)}`}`;
  return (
    <li className="border-b py-3 text-base first:pt-0 last:border-b-0 last:pb-0">
      <p className="font-medium">{d.nom}</p>
      <p>{groupe(d.groupes[0], d.na, d.ma)}</p>
      <p>{groupe(d.groupes[1], d.nb, d.mb)}</p>
      <p className="text-muted-foreground">
        {d.ecart !== null && `Écart : ${d.ecart > 0 ? "+" : ""}${fmt(d.ecart, 1)} ${d.unite}. `}
        {d.retenu ? "Affiché." : `Pas affiché : ${d.raison}.`}
      </p>
    </li>
  );
}
