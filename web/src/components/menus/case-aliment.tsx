type Props = {
  nom: string;
  /** Sous le nom */
  detail?: string;
  /** À droite */
  quantite?: string;
  coche: boolean;
  changer: (coche: boolean) => void;
};

/** Une ligne à cocher, assez grande pour le pouce */
export function CaseAliment({ nom, detail, quantite, coche, changer }: Props) {
  return (
    <li className="border-b last:border-b-0">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-base">
        <input type="checkbox" checked={coche} onChange={(e) => changer(e.target.checked)} className="peer size-6 shrink-0 accent-primary" />
        <span className="min-w-0 flex-1 peer-checked:text-muted-foreground">
          <span className="block">{nom}</span>
          {detail && <span className="block text-muted-foreground">{detail}</span>}
        </span>
        {quantite && <span className="shrink-0 font-semibold peer-checked:text-muted-foreground">{quantite}</span>}
      </label>
    </li>
  );
}
