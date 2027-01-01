import { useState } from "react";
import { CaseAccord } from "@/components/case-accord";
import { Carte } from "@/components/carte";
import { Confirmation } from "@/components/confirmation";
import { LigneValeur } from "@/components/ligne-valeur";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { depenseWhoopValable } from "@/lib/calculs/calories";
import { ilYA } from "@/lib/calculs/il-y-a";
import { fmt } from "@/lib/calculs/nombres";
import { useWhoop } from "@/lib/donnees/use-whoop";
import type { RetourWhoop } from "@/lib/retour-whoop";
import type { EtatWhoop, Profil } from "@/lib/types";

const depuis = (iso: string | null) => (iso ? ilYA(Date.parse(iso), Date.now()) : "jamais");

type Props = { compte: string; profil: Profil; etat: EtatWhoop | null; aujourdhui: string; retour?: RetourWhoop };

export function ContenuWhoop({ compte, profil, etat, aujourdhui, retour }: Props) {
  const { occupe, message, relier, mettreAJour, deconnecter } = useWhoop(compte, aujourdhui, retour);
  const [question, setQuestion] = useState(false);
  const [accord, setAccord] = useState(false);
  const depense = depenseWhoopValable(profil, aujourdhui);
  const relie = (texte: string) => (occupe === "relier" ? "Ouverture de Whoop…" : texte);

  if (!etat)
    return (
      <Carte titre="Whoop">
        <p className="text-base text-muted-foreground">
          Relie ton Whoop : ta dépense réelle remplace la formule, et tes séances, ton sommeil et ta récupération arrivent tout seuls.
        </p>
        <p className="text-base text-muted-foreground">
          « Déconnecter » efface ces données de ton compte et retire ton accord, quand tu veux.
        </p>
        <CaseAccord nom="accord-whoop" coche={accord} changer={setAccord}>
          J’accepte que Coach lise et garde mes séances, mon sommeil, ma récupération et ma dépense Whoop.
        </CaseAccord>
        <MessageFormulaire {...message} />
        <Button variant="outline" disabled={!!occupe || !accord} onClick={() => relier(true)}>{relie("Relier mon Whoop")}</Button>
      </Carte>
    );

  return (
    <Carte titre="Whoop">
      <dl>
        <LigneValeur nom="Relié, mis à jour" valeur={depuis(etat.derniereSynchro)} />
        {depense && <LigneValeur nom="Dépense mesurée" valeur={`${fmt(depense.kcal)} kcal par jour`} />}
      </dl>
      {!depense && <p className="text-base text-muted-foreground">La dépense mesurée remplacera la formule dès qu’il y aura 7 journées complètes.</p>}
      {etat.aRenouveler && (
        <>
          <p role="alert" className="text-base font-medium">Whoop demande une nouvelle autorisation. Tes données sont gardées : il suffit de l’accepter à nouveau.</p>
          <Button disabled={!!occupe} onClick={() => relier()}>{relie("Renouveler l’autorisation")}</Button>
        </>
      )}
      <MessageFormulaire {...message} />
      <Button variant="outline" disabled={!!occupe} onClick={mettreAJour}>{occupe === "maj" ? "Mise à jour…" : "Mettre à jour"}</Button>
      <Button variant="ghost" className="text-destructive" disabled={!!occupe} onClick={() => setQuestion(true)}>
        {occupe === "deconnecter" ? "Déconnexion…" : "Déconnecter mon Whoop"}
      </Button>
      {question && (
        <Confirmation
          titre="Déconnecter ton Whoop ?"
          texte="Toutes les données Whoop seront effacées de ton compte, sur tous tes appareils, y compris les séances ajoutées par Whoop. Tu pourras le relier à nouveau plus tard."
          oui="Déconnecter"
          confirmer={() => {
            setQuestion(false);
            void deconnecter();
          }}
          annuler={() => setQuestion(false)}
        />
      )}
    </Carte>
  );
}
