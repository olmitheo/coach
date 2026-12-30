"use client";

import { Info as IconeInfo } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "@/components/ui/button";

/** Un « i » qui ouvre une explication courte. Un paragraphe par texte. */
export function Info({ titre, textes }: { titre: string; textes: string[] }) {
  const boite = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <Button variant="ghost" size="icon" aria-label={`Explication : ${titre}`} onClick={() => boite.current?.showModal()} className="-my-1 -mr-3">
        <IconeInfo aria-hidden="true" className="size-5 text-muted-foreground" />
      </Button>
      <dialog
        ref={boite}
        aria-labelledby={id}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-carte bg-background text-foreground shadow-carte backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-bloc p-carte">
          <h2 id={id} className="text-lg font-semibold">{titre}</h2>
          {textes.map((t) => <p key={t} className="text-base">{t}</p>)}
          <Button variant="outline" onClick={() => boite.current?.close()}>Fermer</Button>
        </div>
      </dialog>
    </>
  );
}
