"use client";

import { useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { useAujourdhui } from "@/lib/aujourdhui";
import type { EtatFormulaire } from "@/lib/compte";
import { enregistrerFichier, preparerExport } from "@/lib/donnees/preparer-export";
import { nombreAEnvoyer } from "@/lib/horsligne/appliquer";
import { lireEtat, relireTelephone } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";

/** En deux temps : l'iPhone n'ouvre sa feuille de partage que juste après un toucher */
export function BoutonExport({ compte }: { compte: string }) {
  const aujourdhui = useAujourdhui();
  const [occupe, setOccupe] = useState(false);
  const [fichier, setFichier] = useState<File | null>(null);
  const [message, setMessage] = useState<EtatFormulaire>({});

  async function preparer() {
    setOccupe(true);
    setMessage({});
    try {
      // Les derniers changements de ce téléphone d'abord
      await relireTelephone();
      await vider(compte);
      if (nombreAEnvoyer(lireEtat().file, compte)) setMessage({ erreur: "Des changements de ce téléphone ne sont pas encore envoyés. Réessaie avec Internet." });
      else {
        const contenu = await preparerExport(compte, new Date());
        setFichier(new File([JSON.stringify(contenu, null, 2)], `coach-export-${aujourdhui}.json`, { type: "application/json" }));
      }
    } catch {
      setMessage({ erreur: "L’export n’a pas pu être préparé en entier, donc aucun fichier n’est créé. Réessaie avec Internet." });
    }
    setOccupe(false);
  }

  async function enregistrer() {
    if (!fichier || !(await enregistrerFichier(fichier))) return;
    setFichier(null);
    setMessage({ succes: "Fichier prêt. Garde-le dans un endroit sûr : il contient tes données de santé." });
  }

  return (
    <div className="flex flex-col gap-2.5">
      {fichier ? (
        <Button onClick={enregistrer}>Enregistrer le fichier</Button>
      ) : (
        <Button variant="outline" disabled={occupe || !aujourdhui} onClick={preparer}>
          {occupe ? "Préparation…" : "Exporter mes données"}
        </Button>
      )}
      <MessageFormulaire {...message} />
    </div>
  );
}
