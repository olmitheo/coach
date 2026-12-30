type Props = { nom: string; legende: string; options: Record<string, string>; valeur?: string | null };

/** Un seul choix possible, sur deux colonnes (cinq réponses courtes ou plus) */
export function ChoixGrille({ nom, legende, options, valeur }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-medium">{legende}</legend>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(options).map(([id, libelle]) => (
          <label
            key={id}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border bg-card px-2 py-1.5 text-center text-base leading-tight font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2"
          >
            <input type="radio" name={nom} value={id} defaultChecked={id === valeur} className="sr-only" />
            {libelle}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
