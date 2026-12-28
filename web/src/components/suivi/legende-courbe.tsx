export function LegendeCourbe({ objectif }: { objectif: boolean }) {
  const lignes = [
    ["Pesées", <circle key="p" cx="10" cy="6" r="3" className="fill-input" />],
    ["Moyenne 7 jours", <path key="m" d="M1 6H19" strokeWidth="2" strokeLinecap="round" className="stroke-foreground" />],
    objectif && ["Objectif", <path key="o" d="M0 6H20" strokeWidth="1.5" strokeDasharray="4 4" className="stroke-marque-texte" />],
  ].filter((l) => l !== false);
  return (
    <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {lignes.map(([nom, dessin]) => (
        <span key={String(nom)} className="flex items-center gap-1.5">
          <svg aria-hidden="true" width="20" height="12">{dessin}</svg>
          {nom}
        </span>
      ))}
    </figcaption>
  );
}
