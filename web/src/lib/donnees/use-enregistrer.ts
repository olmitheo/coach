"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { EtatFormulaire } from "@/lib/compte";
import { envoyer, type Demande } from "./envoyer";

/** Enregistre des lignes du suivi, dit si ça a marché, et met la page à jour */
export function useEnregistrer(compte: string) {
  const router = useRouter();
  const [attente, setAttente] = useState(false);
  const [enRelecture, relireLaPage] = useTransition();
  const [message, setMessage] = useState<EtatFormulaire>({});

  async function enregistrer(demandes: Demande[], succes: string, apres?: () => void) {
    setAttente(true);
    setMessage({});
    const erreur = await envoyer(compte, demandes);
    setMessage(erreur ? { erreur } : { succes });
    setAttente(false);
    if (!erreur) relireLaPage(() => {
      apres?.();
      router.refresh();
    });
  }
  return { attente: attente || enRelecture, message, enregistrer, effacerMessage: () => setMessage({}) };
}
