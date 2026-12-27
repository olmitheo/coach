"use client";

import { useActionState } from "react";
import { seConnecter } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";

export function FormulaireConnexion() {
  const [etat, action] = useActionState(seConnecter, {});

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
      <Champ
        nom="motdepasse"
        libelle="Mot de passe"
        type="password"
        autoComplete="current-password"
        required
      />
      <MessageFormulaire {...etat} />
      <BoutonEnvoi>Se connecter</BoutonEnvoi>
    </form>
  );
}
