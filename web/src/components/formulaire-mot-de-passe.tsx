"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changerMotDePasse } from "@/app/actions/compte";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { buttonVariants } from "@/components/ui/button";
import { MOT_DE_PASSE_MIN } from "@/lib/compte";

export function FormulaireMotDePasse({ email }: { email: string }) {
  const [etat, action] = useActionState(changerMotDePasse, {});

  if (etat.succes)
    return (
      <>
        <MessageFormulaire {...etat} />
        <Link href="/" className={buttonVariants()}>
          Aller à Aujourd’hui
        </Link>
      </>
    );

  return (
    <form action={action} className="flex flex-col gap-4">
      {/* Aide le gestionnaire de mots de passe à ranger le nouveau au bon endroit */}
      <input type="text" name="email" autoComplete="username" defaultValue={email} readOnly hidden />
      <Champ
        nom="motdepasse"
        libelle="Nouveau mot de passe"
        aide={`Au moins ${MOT_DE_PASSE_MIN} caractères.`}
        type="password"
        autoComplete="new-password"
        minLength={MOT_DE_PASSE_MIN}
        required
      />
      <Champ
        nom="confirmation"
        libelle="Le même, encore une fois"
        type="password"
        autoComplete="new-password"
        required
      />
      <MessageFormulaire {...etat} />
      <BoutonEnvoi>Changer le mot de passe</BoutonEnvoi>
    </form>
  );
}
