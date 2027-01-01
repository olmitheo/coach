"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCheminReel } from "@/lib/chemin-reel";
import { Icone } from "@/components/icone";
import { ONGLETS } from "@/lib/onglets";

export function BarreOnglets({ rechargement = false }: { rechargement?: boolean }) {
  const cheminNext = usePathname();
  const cheminReel = useCheminReel(); // hors ligne, le HTML a été fabriqué pour /offline
  const page = rechargement ? cheminReel : cheminNext;
  const chemin = page === "/bilan" ? "/suivi" : page; // le bilan s'ouvre depuis Suivi
  // Une page hors ligne garde sa propre CSP : la quitter doit recharger
  const Lien = rechargement ? "a" : Link;

  // Pendant l'installation ou l'accord, une seule chose à faire
  if (chemin === "/installation" || chemin === "/accord") return null;

  return (
    <nav
      aria-label="Navigation"
      className="fixed inset-x-0 bottom-0 mx-auto grid max-w-[480px] grid-cols-4 border-t bg-background px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+8px)]"
    >
      {ONGLETS.map(({ href, nom, icone }) => (
        <Lien
          key={href}
          href={href}
          aria-current={chemin === href || chemin?.startsWith(`${href}/`) ? "page" : undefined}
          className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-md text-xs text-muted-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
        >
          <Icone nom={icone} />
          {nom}
        </Lien>
      ))}
    </nav>
  );
}
