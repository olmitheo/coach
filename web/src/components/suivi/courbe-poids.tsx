import { LegendeCourbe } from "@/components/suivi/legende-courbe";
import { tracerCourbe } from "@/lib/calculs/courbe";
import { dateCourte } from "@/lib/calculs/dates";
import type { Pesee, Profil } from "@/lib/types";

// La largeur d'une carte sur iPhone : le dessin est affiché presque à sa taille, ses textes restent lisibles
const LARGEUR = 300;
const HAUTEUR = 200;

type Props = { profil: Profil; pesees: Pesee[]; debut: string; fin: string };

export function CourbePoids({ profil, pesees, debut, fin }: Props) {
  const c = tracerCourbe({ profil, pesees }, debut, fin, { largeur: LARGEUR, hauteur: HAUTEUR });
  return (
    <figure className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} role="img" aria-label={c.description} className="w-full text-[13px]">
        {c.reperes.map((r) => (
          <g key={r.y}>
            <path d={`M${c.gauche} ${r.y}H${LARGEUR}`} className="stroke-border" />
            <text x="0" y={r.y + 4} className="fill-muted-foreground">{r.texte}</text>
          </g>
        ))}
        {c.points.map((p) => <circle key={p.date} cx={p.x} cy={p.y} r={c.rayon} className="fill-input" />)}
        <path d={c.chemin} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-foreground" />
        {c.vise && (
          <>
            <path d={`M${c.gauche} ${c.vise.y}H${LARGEUR}`} strokeWidth="1.5" strokeDasharray="4 4" className="stroke-marque-texte" />
            <text x={LARGEUR} y={c.vise.y - 6} textAnchor="end" className="fill-marque-texte">{c.vise.texte}</text>
          </>
        )}
        <text x={c.gauche} y={HAUTEUR - 6} className="fill-muted-foreground">{dateCourte(debut)}</text>
        <text x={LARGEUR} y={HAUTEUR - 6} textAnchor="end" className="fill-muted-foreground">{dateCourte(fin)}</text>
        {!c.points.length && (
          <text x={(c.gauche + LARGEUR) / 2} y={HAUTEUR / 2 - 20} textAnchor="middle" className="fill-muted-foreground">
            Aucune pesée sur cette période
          </text>
        )}
      </svg>
      <LegendeCourbe objectif={c.vise !== null} />
    </figure>
  );
}
