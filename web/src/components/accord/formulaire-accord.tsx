"use client";

import { useActionState } from "react";
import { donnerAccord } from "@/app/actions/accord";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { CaseAccord } from "@/components/case-accord";
import { MessageFormulaire } from "@/components/message-formulaire";

export function FormulaireAccord() {
  const [etat, action] = useActionState(donnerAccord, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <CaseAccord nom="accord">J’accepte que Coach utilise mes données de santé pour me proposer mes repas et mes séances.</CaseAccord>
      <MessageFormulaire {...etat} />
      <BoutonEnvoi>Continuer</BoutonEnvoi>
    </form>
  );
}
