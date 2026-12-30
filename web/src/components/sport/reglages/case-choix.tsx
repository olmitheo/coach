type Props = { nom: string; valeur: string; libelle: string; detail?: string; coche: boolean };

/** Une case à cocher sur toute la largeur */
export function CaseChoix({ nom, valeur, libelle, detail, coche }: Props) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b py-2 text-base last:border-b-0">
      <input type="checkbox" name={nom} value={valeur} defaultChecked={coche} className="size-6 shrink-0 accent-primary" />
      <span className="min-w-0">
        <span className="block">{libelle}</span>
        {detail && <span className="block text-muted-foreground">{detail}</span>}
      </span>
    </label>
  );
}
