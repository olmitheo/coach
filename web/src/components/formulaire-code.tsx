"use client";

import { useActionState } from "react";
import { verifierCode } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { LONGUEUR_CODE } from "@/lib/compte";

export function FormulaireCode({ email }: { email: string }) {
  const [etat, action] = useActionState(verifierCode, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <Champ
        nom="email"
        libelle="E-mail"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        defaultValue={etat.email ?? email}
        required
      />
      <Champ
        nom="code"
        libelle={`Code à ${LONGUEUR_CODE} chiffres`}
        aide="Il expire au bout d’une heure."
        inputMode="numeric"
        autoComplete="one-time-code"
        required
      />
      <MessageFormulaire {...etat} />
      <BoutonEnvoi>Continuer</BoutonEnvoi>
    </form>
  );
}
