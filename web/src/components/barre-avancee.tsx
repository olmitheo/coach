type Props = {
  pourcent: number;
  libelle: string;
  /** L'objectif est dépassé : la barre change de couleur */
  depasse?: boolean;
};

/** Une barre d'avancée. Dessinée en SVG : la CSP interdit l'attribut style. */
export function BarreAvancee({ pourcent, libelle, depasse }: Props) {
  return (
    <svg role="img" aria-label={`${pourcent} % ${libelle}`} className="h-2 w-full rounded-full bg-piste">
      <rect width={`${Math.min(100, pourcent)}%`} height="100%" rx="4" className={depasse ? "fill-depasse" : "fill-remplissage"} />
    </svg>
  );
}
