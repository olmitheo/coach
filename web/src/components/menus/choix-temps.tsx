export type Temps = "vite" | "cuisiner";
const NOMS: Record<Temps, string> = { vite: "Vite fait", cuisiner: "Envie de cuisiner" };

export function ChoixTemps({ valeur, changer }: { valeur: Temps; changer: (temps: Temps) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Temps de cuisine</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-card p-1">
        {(Object.keys(NOMS) as Temps[]).map((t) => (
          <label
            key={t}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-md px-1.5 text-center text-base leading-tight font-medium has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2"
          >
            <input type="radio" name="temps" value={t} checked={t === valeur} onChange={() => changer(t)} className="sr-only" />
            {NOMS[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
