type Props<T extends string> = { nom: string; legende: string; options: { id: T; nom: string }[]; valeur: T; changer: (id: T) => void };

/** Un seul choix, qui agit tout de suite. Deux par ligne. */
export function ChoixRapide<T extends string>({ nom, legende, options, valeur, changer }: Props<T>) {
  return (
    <fieldset>
      <legend className="sr-only">{legende}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-card p-1">
        {options.map((o) => (
          <label
            key={o.id}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1.5 text-center text-base leading-tight font-medium has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2"
          >
            <input type="radio" name={nom} value={o.id} checked={o.id === valeur} onChange={() => changer(o.id)} className="sr-only" />
            {o.nom}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
