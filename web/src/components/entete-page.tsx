import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Icone } from "@/components/icone";

export function EntetePage({
  titre,
  sousTitre,
  avecProfil = true,
  rechargement = false,
  retour,
}: {
  titre: string;
  sousTitre?: string;
  avecProfil?: boolean;
  /** Le lien recharge vraiment la page (utile hors ligne) */
  rechargement?: boolean;
  /** Une sous-page : la page d'où l'on vient */
  retour?: { href: string; nom: string };
}) {
  const Lien = rechargement ? "a" : Link;
  return (
    <header className="flex min-h-11 items-center justify-between gap-2">
      {retour && (
        <Lien href={retour.href} aria-label={`Retour : ${retour.nom}`} className="-ml-3 flex size-11 shrink-0 items-center justify-center self-start rounded-md">
          <ChevronLeft aria-hidden="true" className="size-6" />
        </Lien>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">
          {titre}
        </h1>
        {sousTitre && <p className="mt-1 text-base text-muted-foreground">{sousTitre}</p>}
      </div>
      {avecProfil && (
        <Lien
          href="/profil"
          aria-label="Profil"
          className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-md"
        >
          <Icone nom="profil" />
        </Lien>
      )}
    </header>
  );
}
