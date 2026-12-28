"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EtatFormulaire } from "@/lib/compte";
import type { Profil } from "@/lib/types";
import { changerProfil } from "./changer-profil";

/** Un réglage du Profil : enregistre, dit si ça a marché, et met la page à jour */
export function useChangerProfil(compte: string) {
  const router = useRouter();
  const [attente, setAttente] = useState(false);
  const [enRelecture, relireLaPage] = useTransition();
  const [message, setMessage] = useState<EtatFormulaire>({});

  /** apres : une fois enregistré, en même temps que la page à jour (sans revoir l'ancien texte un instant) */
  async function changer(changement: (p: Profil) => Profil, succes: string, apres?: () => void) {
    setAttente(true);
    setMessage({});
    const erreur = await changerProfil(compte, changement);
    setMessage(erreur ? { erreur } : { succes });
    setAttente(false);
    if (!erreur) relireLaPage(() => {
      apres?.();
      router.refresh();
    });
  }
  return { attente: attente || enRelecture, message, changer, effacerMessage: () => setMessage({}) };
}
