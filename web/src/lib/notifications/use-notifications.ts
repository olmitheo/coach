"use client";

import { useEffect, useState } from "react";
import type { EtatFormulaire } from "@/lib/compte";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import type { Profil } from "@/lib/types";
import { demanderNotifications } from "./demander";
import { lireReglages, type ReglagesRappels, reglagesRappels } from "./reglages";
import { abonnerCeTelephone, desabonnerCeTelephone, etatDuTelephone, type EtatTelephone } from "./telephone";

const avec = (changer: (r: ReglagesRappels) => ReglagesRappels) => (p: Profil): Profil => ({ ...p, notifications: { ...p.notifications, ...changer(reglagesRappels(p)) } });

/** Les rappels dans le Profil. ici : l'état de ce téléphone, null tant qu'il n'est pas connu. */
export function useNotifications(compte: string) {
  const { attente, message, changer, effacerMessage } = useChangerProfil(compte);
  const [ici, setIci] = useState<EtatTelephone | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [reponse, setReponse] = useState<EtatFormulaire>({});
  useEffect(() => {
    void etatDuTelephone().then(setIci);
  }, []);

  async function faire(action: () => Promise<EtatFormulaire>) {
    setOccupe(true);
    setReponse({});
    effacerMessage();
    setReponse(await action());
    setIci(await etatDuTelephone());
    setOccupe(false);
  }

  return {
    ici, attente: attente || occupe, message: message.erreur || message.succes ? message : reponse,
    activer: () => faire(async () => {
      const erreur = await abonnerCeTelephone(compte);
      if (erreur) return { erreur };
      await changer(avec((r) => ({ ...r, active: true })), "C’est prêt. Tu peux faire un essai.");
      return {};
    }),
    desactiver: () => faire(async () => ((await desabonnerCeTelephone(compte)) ? { succes: "Plus de rappels sur ce téléphone." } : { erreur: "Impossible de désactiver pour le moment. Réessaie." })),
    essayer: () => faire(async () => {
      const r = await demanderNotifications(compte, { action: "test" });
      if (typeof r === "string") return { erreur: r };
      return r.recues ? { succes: "Notification envoyée : elle arrive dans quelques secondes." } : { erreur: "L’envoi a échoué. Désactive, puis réactive les rappels." };
    }),
    regler: (champs: FormData) => {
      setReponse({});
      void changer(avec((r) => lireReglages(champs, r)), "Tes rappels sont enregistrés.");
    },
  };
}
