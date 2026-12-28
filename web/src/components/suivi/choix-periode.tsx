const PERIODES = [[28, "4 semaines"], [91, "3 mois"], [365, "1 an"]] as const;

export function ChoixPeriode({ jours, choisir }: { jours: number; choisir: (jours: number) => void }) {
  return (
    <div role="group" aria-label="Période de la courbe" className="grid grid-cols-[4fr_3fr_3fr] gap-2">
      {PERIODES.map(([nombre, nom]) => (
        <button
          key={nombre}
          type="button"
          aria-pressed={jours === nombre}
          onClick={() => choisir(nombre)}
          className="min-h-11 rounded-md border border-transparent text-base text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-input aria-pressed:bg-background aria-pressed:font-medium aria-pressed:text-foreground"
        >
          {nom}
        </button>
      ))}
    </div>
  );
}
