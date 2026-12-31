import { JOURS } from "@/lib/calculs/reglages";

export function JoursPesee({ choisis }: { choisis: string[] }) {
  return (
    <fieldset>
      <legend className="sr-only">Mes jours de pesée</legend>
      <div className="grid grid-cols-7 gap-1">
        {JOURS.map((j) => (
          <label key={j.id} className="flex h-11 cursor-pointer items-center justify-center rounded-lg border bg-card text-base font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2">
            <input type="checkbox" name="jour-pesee" value={j.id} defaultChecked={choisis.includes(j.id)} aria-label={j.nom} className="sr-only" />
            <span aria-hidden="true">{j.court}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
