"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { recommencerInstallation } from "@/app/actions/profil";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { useAujourdhui } from "@/lib/aujourdhui";
import { MOT_RECOMMENCER } from "@/lib/calculs/recommencer";
import { effacerCompte } from "@/lib/horsligne/magasin";

export function FormulaireRecommencer({ compte }: { compte: string }) {
  const router = useRouter();
  const aujourdhui = useAujourdhui();
  const [mot, setMot] = useState("");
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const confirme = mot.trim().toUpperCase() === MOT_RECOMMENCER;

  async function effacer(evenement: FormEvent) {
    evenement.preventDefault();
    if (!confirme || !aujourdhui || attente) return;
    setAttente(true);
    setErreur(undefined);
    const panne = await recommencerInstallation(compte, aujourdhui)
      .catch(() => "La réponse n’est pas arrivée. Vérifie ta connexion, puis ouvre ton Profil pour voir si c’est fait.");
    if (panne) {
      setErreur(panne);
      setAttente(false);
      return;
    }
    await effacerCompte(compte).catch(() => {}); // la copie et la file d'avant n'ont plus de sens
    router.replace("/installation");
    router.refresh();
  }

  return (
    <form noValidate onSubmit={effacer} className="flex flex-col gap-4">
      <Champ
        nom="mot"
        libelle={`Tape ${MOT_RECOMMENCER} pour confirmer`}
        value={mot}
        onChange={(e) => setMot(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />
      <MessageFormulaire erreur={erreur} />
      <Button type="submit" variant="destructive" disabled={!confirme || attente || !aujourdhui}>
        {attente ? "Un instant…" : "Tout effacer"}
      </Button>
    </form>
  );
}
