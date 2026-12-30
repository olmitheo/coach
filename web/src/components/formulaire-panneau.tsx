import type { FormEvent, ReactNode } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";

type Props = { attente: boolean; erreur?: string; enregistrer: (champs: FormData) => void; changer?: (champs: FormData) => void; bouton?: string; children: ReactNode };

/** Le cadre commun des formulaires d'un panneau : les champs, l'erreur, puis le bouton */
export function FormulairePanneau({ attente, erreur, enregistrer, changer, bouton = "Enregistrer", children }: Props) {
  function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    enregistrer(new FormData(evenement.currentTarget));
  }
  return (
    <form noValidate onSubmit={envoyer} onInput={(e) => changer?.(new FormData(e.currentTarget))} className="flex flex-col gap-ecran">
      {children}
      <div className="flex flex-col gap-2">
        <MessageFormulaire erreur={erreur} />
        <Button type="submit" disabled={attente}>{attente ? "Un instant…" : bouton}</Button>
      </div>
    </form>
  );
}
