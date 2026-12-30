type Props = {
  nom: string;
  legende: string;
  options: Record<string, string>;
  valeur?: string | null;
};

/** Un seul choix possible, côte à côte (deux ou trois réponses courtes) */
export function ChoixSegments({ nom, legende, options, valeur }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-medium">{legende}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-card p-1">
        {Object.entries(options).map(([id, libelle]) => (
          <label
            key={id}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1.5 text-center text-base leading-tight font-medium has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name={nom}
              value={id}
              defaultChecked={id === valeur}
              className="sr-only"
            />
            {libelle}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
