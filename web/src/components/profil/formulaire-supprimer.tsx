"use client";

import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { Confirmation } from "@/components/confirmation";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { MOT_SUPPRIMER } from "@/lib/compte";
import { demanderSuppression } from "@/lib/donnees/supprimer-compte";
import { effacerCompte } from "@/lib/horsligne/magasin";
import { desabonnerCeTelephone } from "@/lib/notifications/telephone";

const REFUS = {
  motdepasse: "Mot de passe incorrect. Rien n’est supprimé.",
  attendre: "Trop d’essais. Attends quelques minutes, puis réessaie.",
};

export function FormulaireSupprimer({ compte, email }: { compte: string; email: string }) {
  const [mot, setMot] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const [sansReponse, setSansReponse] = useState(false);
  const pret = mot.trim().toUpperCase() === MOT_SUPPRIMER && motDePasse !== "";

  async function supprimer(sansWhoop: boolean) {
    setAttente(true);
    setErreur(undefined);
    const reponse = await demanderSuppression(compte, motDePasse, sansWhoop);
    if (typeof reponse !== "string" && reponse.resultat === "supprime") {
      // Le compte n'existe plus : ce téléphone oublie sa copie et ses rappels
      await Promise.allSettled([effacerCompte(compte), desabonnerCeTelephone(compte)]);
      window.location.replace(`/connexion?compte=${reponse.whoopRetire ? "supprime" : "supprime-sauf-whoop"}`);
      return;
    }
    if (typeof reponse === "string") setErreur(reponse);
    else if (reponse.resultat === "whoop") setSansReponse(true);
    else setErreur(REFUS[reponse.resultat]);
    setAttente(false);
  }

  function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    if (pret && !attente) void supprimer(false);
  }

  return (
    <form noValidate onSubmit={envoyer} className="flex flex-col gap-4">
      <input type="text" name="email" autoComplete="username" value={email} readOnly hidden />
      <Champ
        nom="motdepasse"
        libelle="Ton mot de passe"
        type="password"
        autoComplete="current-password"
        value={motDePasse}
        onChange={(e) => setMotDePasse(e.target.value)}
      />
      <Champ
        nom="mot"
        libelle={`Tape ${MOT_SUPPRIMER} pour confirmer`}
        value={mot}
        onChange={(e) => setMot(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />
      <MessageFormulaire erreur={erreur} />
      <Button type="submit" variant="destructive" disabled={!pret || attente}>
        {attente ? "Suppression…" : "Supprimer mon compte"}
      </Button>
      {sansReponse && (
        <Confirmation
          titre="Whoop ne répond pas"
          texte="Rien n’est supprimé pour l’instant. Tu peux réessayer plus tard, ou supprimer quand même : il faudra alors retirer toi-même l’accès de Coach dans l’appli Whoop."
          oui="Supprimer quand même"
          non="Réessayer plus tard"
          confirmer={() => {
            setSansReponse(false);
            void supprimer(true);
          }}
          annuler={() => setSansReponse(false)}
        />
      )}
    </form>
  );
}
