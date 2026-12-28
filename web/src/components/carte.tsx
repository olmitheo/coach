import { useId, type ReactNode } from "react";

/** Le cadre de tous les écrans : mêmes arrondis, mêmes marges */
export function Carte({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-bloc rounded-carte bg-card p-carte shadow-carte">
      <h2 id={id} className="text-base font-semibold">{titre}</h2>
      {children}
    </section>
  );
}
