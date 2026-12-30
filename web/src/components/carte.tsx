import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";

/** rechargement : hors ligne, quitter la page doit la recharger */
export type LienCarte = { href: string; rechargement?: boolean };

/** Le cadre de tous les écrans : mêmes arrondis, mêmes marges. Avec un lien, toute la carte se touche. */
export function Carte({ titre, lien, children }: { titre: string; lien?: LienCarte; children: ReactNode }) {
  const id = useId();
  const Lien = lien?.rechargement ? "a" : Link;
  return (
    <section aria-labelledby={id} className="relative isolate flex flex-col gap-bloc rounded-carte bg-card p-carte shadow-carte has-[h2>a:focus-visible]:ring-3 has-[h2>a:focus-visible]:ring-ring/50">
      <h2 id={id} className="text-base font-semibold">
        {lien ? (
          <Lien href={lien.href} className="flex items-center justify-between gap-3 outline-none after:absolute after:inset-0">
            {titre}
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </Lien>
        ) : titre}
      </h2>
      {children}
    </section>
  );
}
