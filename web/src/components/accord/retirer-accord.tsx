"use client";

import { useState } from "react";
import { retirerAccord } from "@/app/actions/accord";
import { Confirmation } from "@/components/confirmation";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import { effacerCompte, lireEtat, relireTelephone } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";
import { desabonnerCeTelephone } from "@/lib/notifications/telephone";

/** L'appli s'arrête : plus de rappels, plus de copie sur ce téléphone. Les données restent dans le compte jusqu'à sa suppression. */
export function RetirerAccord({ compte }: { compte: string }) {
  const [question, setQuestion] = useState(false);
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string>();

  async function retirer() {
    setQuestion(false);
    setAttente(true);
    setErreur(undefined);
    // Après, plus rien ne pourrait partir : ce qui attend serait perdu
    await relireTelephone();
    await vider(compte);
    const panne = nombreAEnvoyer(lireEtat().file, compte)
      ? "Des changements de ce téléphone ne sont pas encore envoyés. Réessaie avec Internet."
      : await retirerAccord(compte).catch(() => "Pas de connexion : ton accord n’est pas retiré. Réessaie avec Internet.");
    if (panne) {
      setErreur(panne);
      setAttente(false);
      return;
    }
    await Promise.allSettled([effacerCompte(compte), desabonnerCeTelephone(compte)]);
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-2.5">
      <MessageFormulaire erreur={erreur} />
      <Button variant="ghost" className="text-destructive" disabled={attente} onClick={() => setQuestion(true)}>
        {attente ? "Un instant…" : "Retirer mon accord"}
      </Button>
      {question && (
        <Confirmation
          titre="Retirer ton accord ?"
          texte="Coach s’arrête sur tous tes appareils et n’envoie plus de rappels. Tes données restent dans ton compte : tu pourras les exporter, tout supprimer, ou redonner ton accord."
          oui="Retirer mon accord"
          confirmer={() => void retirer()}
          annuler={() => setQuestion(false)}
        />
      )}
    </div>
  );
}
