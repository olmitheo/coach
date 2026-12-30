"use client";

import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import { niveauAccepte, niveauPlusTard, type PropositionNiveau } from "@/lib/sport/niveaux";
import { NIVEAUX_SPORT } from "@/lib/sport/preferences";

type Props = { compte: string; niveau: PropositionNiveau; aujourdhui: string };

/** Trois semaines de séances faciles : passer au niveau d'après ? Un réglage du profil : il faut Internet. */
export function CarteNiveau({ compte, niveau: n, aujourdhui }: Props) {
  const { attente, message, changer } = useChangerProfil(compte);
  const sport = n.discipline === "muscu" ? "muscu" : "course";
  const suivant = NIVEAUX_SPORT[n.suivant];
  return (
    <Carte titre="Passer au niveau supérieur ?">
      <p className="text-base">
        Tes séances de {sport} sont notées faciles depuis 3 semaines. Tu peux passer de « {NIVEAUX_SPORT[n.actuel].nom} » à « {suivant.nom} » : {suivant.detail.toLowerCase()}.
      </p>
      <MessageFormulaire erreur={message.erreur} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={attente} onClick={() => void changer((p) => niveauPlusTard(p, n, aujourdhui), "")}>Plus tard</Button>
        <Button variant="outline" disabled={attente} onClick={() => void changer((p) => niveauAccepte(p, n, aujourdhui), "")}>Changer</Button>
      </div>
    </Carte>
  );
}
