import type { FormEvent, ReactNode } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";

type Props = { attente: boolean; erreur?: string; enregistrer: (champs: FormData) => void; changer?: (champs: FormData) => void; children: ReactNode };

/** Le cadre commun des réglages : les champs, l'erreur, puis « Enregistrer » */
export function FormulaireReglage({ attente, erreur, enregistrer, changer, children }: Props) {
  function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    enregistrer(new FormData(evenement.currentTarget));
  }
  return (
    <form noValidate onSubmit={envoyer} onInput={(e) => changer?.(new FormData(e.currentTarget))} className="flex flex-col gap-ecran">
      {children}
      <div className="flex flex-col gap-2">
        <MessageFormulaire erreur={erreur} />
        <Button type="submit" disabled={attente}>{attente ? "Un instant…" : "Enregistrer"}</Button>
      </div>
    </form>
  );
}
