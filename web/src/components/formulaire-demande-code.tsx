"use client";

import { useActionState } from "react";
import { demanderCode } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";

export function FormulaireDemandeCode() {
  const [etat, action] = useActionState(demanderCode, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <Champ
        nom="email"
        libelle="E-mail"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        defaultValue={etat.email}
        required
      />
      <MessageFormulaire {...etat} />
      <BoutonEnvoi attente="Envoi…">Recevoir un code</BoutonEnvoi>
    </form>
  );
}
