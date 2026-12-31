"use client";

import { useState, useTransition } from "react";
import { seDeconnecter } from "@/app/actions/compte";
import { Confirmation } from "@/components/confirmation";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import { effacerCompte, lireEtat } from "@/lib/horsligne/magasin";
import { desabonnerCeTelephone } from "@/lib/notifications/telephone";
import { vider } from "@/lib/horsligne/vider";

/** Se déconnecter efface la copie du téléphone. Ce qui n'est pas encore envoyé serait perdu : on le dit avant. */
export function BoutonDeconnexion({ compte }: { compte: string }) {
  const [attente, lancer] = useTransition();
  const [restantes, setRestantes] = useState(0);
  const [erreur, setErreur] = useState<string>();

  function demander() {
    setErreur(undefined);
    lancer(async () => {
      await vider(compte);
      const nombre = nombreAEnvoyer(lireEtat().file, compte);
      if (nombre) setRestantes(nombre);
      else if (!navigator.onLine) setErreur("Il faut Internet pour te déconnecter.");
      else await quitter();
    });
  }

  async function quitter() {
    // Avant de fermer la session : après, on n'a plus le droit d'effacer l'abonnement de ce compte
    if (!(await desabonnerCeTelephone(compte))) {
      setErreur("Les rappels de ce téléphone n’ont pas pu être arrêtés. Réessaie dans un instant.");
      return;
    }
    try {
      await effacerCompte(compte);
    } catch {
      setErreur("La copie de ton téléphone n’a pas pu être effacée. Ferme l’appli, rouvre-la, puis réessaie.");
      return;
    }
    await seDeconnecter();
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Button variant="outline" disabled={attente} onClick={demander}>
        {attente ? "Déconnexion…" : "Se déconnecter de cet appareil"}
      </Button>
      <MessageFormulaire erreur={erreur} />
      {restantes > 0 && (
        <Confirmation
          titre={`${restantes} modification${restantes > 1 ? "s" : ""} pas encore envoyée${restantes > 1 ? "s" : ""}`}
          texte="Si tu te déconnectes maintenant, ce sera perdu. Retrouve Internet et attends l’envoi pour tout garder."
          oui="Me déconnecter et perdre"
          confirmer={() => {
            setRestantes(0);
            if (navigator.onLine) lancer(quitter);
            else setErreur("Il faut Internet pour te déconnecter. Rien n’est perdu.");
          }}
          annuler={() => setRestantes(0)}
        />
      )}
    </div>
  );
}
