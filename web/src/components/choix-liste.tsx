type Option = { nom: string; detail?: string };

type Props = {
  nom: string;
  legende: string;
  /** La question est déjà le titre de l'écran : la légende est seulement lue à voix haute */
  legendeCachee?: boolean;
  options: Record<string, Option>;
  valeur?: string | null;
};

/** Un seul choix possible, avec une explication par ligne */
export function ChoixListe({ nom, legende, legendeCachee, options, valeur }: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={legendeCachee ? "sr-only" : "mb-2 text-[15px] font-medium"}>
        {legende}
      </legend>
      {Object.entries(options).map(([id, { nom: libelle, detail }]) => (
        <label
          key={id}
          className="flex min-h-13 cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-2.5 has-checked:border-ring has-focus-visible:outline-2"
        >
          <input
            type="radio"
            name={nom}
            value={id}
            defaultChecked={id === valeur}
            className="size-5 shrink-0 accent-primary"
          />
          <span className="min-w-0">
            <span className="block text-[15px] font-medium">{libelle}</span>
            {detail && (
              <span className="block text-sm text-muted-foreground">{detail}</span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
