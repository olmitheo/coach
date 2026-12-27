"use client";

import { useActionState } from "react";
import { confirmerLien } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { MessageFormulaire } from "@/components/message-formulaire";

export function FormulaireLien({ tokenHash }: { tokenHash: string }) {
  const [etat, action] = useActionState(confirmerLien, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <MessageFormulaire {...etat} />
      <BoutonEnvoi>Continuer</BoutonEnvoi>
    </form>
  );
}
