import { useDeferredValue, useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { BoutonScanner } from "@/components/repas/bouton-scanner";
import { ChampRecherche } from "@/components/repas/champ-recherche";
import { ListeAliments, type ActionsListe } from "@/components/repas/liste-aliments";
import { Button } from "@/components/ui/button";
import { BOISSONS } from "@/lib/aliments/catalogue";
import { chercherAliments, sansAccents } from "@/lib/aliments/recherche";
import type { Aliment } from "@/lib/types";

type Props = ActionsListe & { perso: Aliment[]; erreur?: string; creer: (nom: string) => void; scanner: () => void; retour: () => void; fermer: () => void };

/** Les boissons par groupe, celles de l'utilisateur en premier */
export function ChoixBoisson({ perso, erreur, creer, scanner, retour, fermer, ...actions }: Props) {
  const [texte, setTexte] = useState("");
  const cherche = useDeferredValue(texte);
  const assez = sansAccents(cherche).trim().length >= 2;
  const trouvees = assez ? chercherAliments(cherche, perso, 500).filter((a) => a.boisson) : [];
  return (
    <Panneau
      titre="Boissons"
      retour={retour}
      fermer={fermer}
      haut={<ChampRecherche libelle="Rechercher une boisson" exemple="Café, cola, bière…" texte={texte} chercher={setTexte} />}
    >
      <MessageFormulaire erreur={erreur} />
      {assez && !trouvees.length && <p role="status" className="text-base text-muted-foreground">Aucune boisson trouvée. Tu peux la créer.</p>}
      {assez ? (
        <ListeAliments aliments={trouvees} {...actions} />
      ) : (
        <>
          <BoutonScanner scanner={scanner} />
          <ListeAliments titre="Mes boissons" aliments={perso.filter((a) => a.boisson && !a.supprime)} {...actions} />
          {BOISSONS.map((b) => <ListeAliments key={b.nom} titre={b.nom} aliments={b.liste} {...actions} />)}
        </>
      )}
      <Button variant="outline" onClick={() => creer(texte.trim())}>Créer une boisson</Button>
    </Panneau>
  );
}
