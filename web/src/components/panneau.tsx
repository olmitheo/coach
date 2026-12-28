"use client";

import { ChevronLeft, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  titre: string;
  /** Absent à la première étape */
  retour?: () => void;
  fermer: () => void;
  /** Reste visible quand la suite défile (la recherche) */
  haut?: ReactNode;
  children: ReactNode;
};

/** Un panneau plein écran. À afficher seulement quand il est ouvert, avec une « key » par étape. */
export function Panneau({ titre, retour, fermer, haut, children }: Props) {
  const id = useId();
  const boite = useRef<HTMLDialogElement>(null);
  const entete = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => { // « layout » : au départ, le panneau se ferme avant d’être retiré, sinon le focus se perd
    const dialogue = boite.current;
    if (!dialogue) return;
    dialogue.showModal();
    entete.current?.focus(); // le nouveau titre est lu, et le clavier ne s'ouvre pas tout seul
    // Le clavier de l'iPhone recouvre l'écran : le panneau prend seulement la partie visible
    const vue = window.visualViewport;
    const ajuster = () => {
      if (!vue) return;
      dialogue.style.height = `${vue.height}px`;
      dialogue.style.marginTop = `${vue.offsetTop}px`;
    };
    ajuster();
    vue?.addEventListener("resize", ajuster);
    vue?.addEventListener("scroll", ajuster);
    return () => {
      vue?.removeEventListener("resize", ajuster);
      vue?.removeEventListener("scroll", ajuster);
      dialogue.close(); // rend le focus au bouton qui l'a ouvert
    };
  }, []);

  return (
    <dialog
      ref={boite}
      aria-labelledby={id}
      onCancel={(evenement) => {
        if (evenement.target !== evenement.currentTarget) return;
        evenement.preventDefault();
        (retour ?? fermer)();
      }}
      className="mx-auto mt-0 mb-auto h-dvh max-h-none w-full max-w-[480px] bg-background text-foreground backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-col gap-bloc border-b px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-bloc">
          <div className="flex min-h-11 items-center gap-1">
            {retour && (
              <Button variant="ghost" size="icon" onClick={retour} aria-label="Retour" className="-ml-3">
                <ChevronLeft aria-hidden="true" className="size-6" />
              </Button>
            )}
            <h2 ref={entete} id={id} tabIndex={-1} className="min-w-0 flex-1 text-xl leading-tight font-semibold outline-none">{titre}</h2>
            <Button variant="ghost" size="icon" onClick={fermer} aria-label="Fermer" className="-mr-3">
              <X aria-hidden="true" className="size-6" />
            </Button>
          </div>
          {haut}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-ecran overflow-y-auto overscroll-contain px-5 pt-ecran pb-[calc(env(safe-area-inset-bottom)+24px)]">
          {children}
        </div>
      </div>
    </dialog>
  );
}
