type Props = { pourcent: number; libelle: string };

/** Une barre d'avancée. Dessinée en SVG : la CSP interdit l'attribut style. */
export function BarreAvancee({ pourcent, libelle }: Props) {
  return (
    <svg role="img" aria-label={`${pourcent} % ${libelle}`} className="h-2 w-full rounded-full bg-piste">
      <rect width={`${pourcent}%`} height="100%" rx="4" className="fill-remplissage" />
    </svg>
  );
}
