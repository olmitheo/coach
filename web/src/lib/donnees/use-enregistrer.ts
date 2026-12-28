"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { EtatFormulaire } from "@/lib/compte";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import { ajouter } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";
import { envoyer } from "./envoyer";

/** Note des lignes du suivi : gardées tout de suite dans le téléphone, puis envoyées. Marche sans réseau. */
export function useEnregistrer(compte: string) {
  const router = useRouter();
  const [attente, setAttente] = useState(false);
  const [message, setMessage] = useState<EtatFormulaire>({});

  async function enregistrer(demandes: DemandeHorsLigne[], succes: string, apres?: () => void) {
    setAttente(true);
    setMessage({});
    let erreur: string | null = null;
    try {
      await ajouter(compte, demandes);
      void vider(compte);
    } catch {
      // Le téléphone ne peut rien garder (navigation privée, plus de place) : il faut Internet
      erreur = await envoyer(compte, demandes);
      if (!erreur) router.refresh();
    }
    setMessage(erreur ? { erreur } : { succes });
    if (!erreur) apres?.();
    setAttente(false);
  }
  return { attente, message, enregistrer, effacerMessage: () => setMessage({}) };
}
