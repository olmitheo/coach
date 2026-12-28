"use client";

import { EntetePage } from "@/components/entete-page";
import { Button } from "@/components/ui/button";

/** Une panne pendant la lecture du compte : rien n'est modifié, on propose de réessayer */
export default function PanneLecture({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <EntetePage titre="Impossible d’afficher la page" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Tes données n’ont pas pu être lues. Rien n’est perdu ni modifié. Réessaie dans un instant.
      </p>
      <Button onClick={retry}>Réessayer</Button>
    </>
  );
}
