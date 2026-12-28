import Link from "next/link";
import { Icone } from "@/components/icone";

export function EntetePage({
  titre,
  sousTitre,
  avecProfil = true,
}: {
  titre: string;
  sousTitre?: string;
  avecProfil?: boolean;
}) {
  return (
    <header className="flex min-h-11 items-center justify-between gap-2">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">
          {titre}
        </h1>
        {sousTitre && <p className="mt-1 text-base text-muted-foreground">{sousTitre}</p>}
      </div>
      {avecProfil && (
        <Link
          href="/profil"
          aria-label="Profil"
          className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-md"
        >
          <Icone nom="profil" />
        </Link>
      )}
    </header>
  );
}
