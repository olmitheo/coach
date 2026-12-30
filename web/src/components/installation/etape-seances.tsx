import { JOURS } from "@/lib/calculs/reglages";

export function EtapeSeances({ jours }: { jours: string[] }) {
  const n = jours.length;
  return (
    <>
      <fieldset>
        <legend className="sr-only">Tes jours de séance</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {JOURS.map((jour) => (
            <label
              key={jour.id}
              className="flex h-12 cursor-pointer items-center justify-center rounded-lg border bg-card font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2"
            >
              <input type="checkbox" name="jours" value={jour.id} defaultChecked={jours.includes(jour.id)} className="sr-only" />
              <span aria-hidden="true">{jour.court}</span>
              <span className="sr-only">{jour.nom}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p aria-live="polite" className="text-base">
        {n ? `${n} séance${n > 1 ? "s" : ""} par semaine` : "Aucun jour choisi"}
      </p>
      <p className="text-base text-muted-foreground">
        L’appli prépare ta semaine avec ce nombre de séances (3 au minimum). Tu pourras le changer dans les réglages du sport.
      </p>
    </>
  );
}
