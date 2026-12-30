import { useId } from "react";
import { Button } from "@/components/ui/button";

type Props = { titre: string; texte: string; oui: string; non?: string; confirmer: () => void; annuler: () => void };

/** Une question avant d'effacer. À afficher seulement quand elle est posée. */
export function Confirmation({ titre, texte, oui, non = "Annuler", confirmer, annuler }: Props) {
  const id = useId();
  return (
    <dialog
      ref={(boite) => {
        if (!boite || boite.open) return;
        boite.showModal();
        boite.querySelector<HTMLButtonElement>("[data-annuler]")?.focus(); // jamais l'action qui efface
      }}
      onCancel={(evenement) => {
        evenement.preventDefault();
        annuler();
      }}
      aria-labelledby={id}
      className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-carte bg-background p-carte text-foreground shadow-carte backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-bloc">
        <h2 id={id} className="text-lg font-semibold">{titre}</h2>
        <p className="text-base">{texte}</p>
        <div className="flex flex-col gap-2">
          <Button variant="destructive" onClick={confirmer}>{oui}</Button>
          <Button data-annuler variant="outline" onClick={annuler}>{non}</Button>
        </div>
      </div>
    </dialog>
  );
}
