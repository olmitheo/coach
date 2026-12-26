import Link from "next/link";
import { Icone } from "@/components/icone";

export function EntetePage({
  titre,
  avecProfil = true,
}: {
  titre: string;
  avecProfil?: boolean;
}) {
  return (
    <header className="flex min-h-11 items-center justify-between gap-2">
      <h1 className="text-2xl leading-tight font-semibold tracking-tight">
        {titre}
      </h1>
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
