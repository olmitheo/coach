import { useDeferredValue } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { BoutonScanner } from "@/components/repas/bouton-scanner";
import { ChampRecherche } from "@/components/repas/champ-recherche";
import { ListeAliments, type ActionsListe } from "@/components/repas/liste-aliments";
import { MesPlats } from "@/components/repas/mes-plats";
import { Button } from "@/components/ui/button";
import { ALIMENTS_LISTE, trouverAliment } from "@/lib/aliments/catalogue";
import { chercherAliments, sansAccents } from "@/lib/aliments/recherche";
import type { Aliment, Plat } from "@/lib/types";

type Props = ActionsListe & {
  titre: string;
  perso: Aliment[];
  plats: Plat[];
  favoris: string[];
  erreur?: string;
  texte: string;
  chercher: (texte: string) => void;
  ajouterPlat: (p: Plat) => void;
  supprimerPlat: (p: Plat) => void;
  ouvrir: (vue: "boissons" | "complements" | "produit" | "scan") => void;
  fermer: () => void;
};

/** Première étape : trouver l'aliment. Avant de taper : les plats, les favoris et les récents. */
export function RechercheAliment({ titre, perso, plats, favoris, erreur, texte, chercher, ajouterPlat, supprimerPlat, ouvrir, fermer, ...actions }: Props) {
  const cherche = useDeferredValue(texte);
  const assez = sansAccents(cherche).trim().length >= 2;
  const trouves = assez ? chercherAliments(cherche, perso) : [];
  // Seulement ce qui est encore proposé : ni les anciens plats de restaurant, ni les aliments supprimés
  const proposes = (ids: string[]) =>
    ids.map((id) => trouverAliment(id, perso)).filter((a): a is Aliment => !!a && a.source !== "restaurant" && !a.supprime);
  const mesFavoris = proposes(favoris);
  const recents = proposes(actions.recents.map((r) => r.alimentId).filter((id) => !favoris.includes(id)));

  return (
    <Panneau
      titre={titre}
      fermer={fermer}
      haut={<ChampRecherche libelle="Rechercher un aliment" exemple="Riz, poulet, œuf…" texte={texte} chercher={chercher} />}
    >
      <MessageFormulaire erreur={erreur} />
      {assez ? (
        <>
          <p role="status" className={trouves.length ? "sr-only" : "text-base text-muted-foreground"}>
            {trouves.length ? `${trouves.length} aliments trouvés` : "Aucun aliment trouvé. Tu peux le créer."}
          </p>
          <ListeAliments aliments={trouves} {...actions} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 *:first:col-span-2">
            <BoutonScanner scanner={() => ouvrir("scan")} />
            <Button variant="outline" onClick={() => ouvrir("boissons")}>Boissons</Button>
            <Button variant="outline" onClick={() => ouvrir("complements")}>Compléments</Button>
          </div>
          <MesPlats plats={plats} perso={perso} ajouter={ajouterPlat} supprimer={supprimerPlat} />
          <ListeAliments titre="Favoris" aliments={mesFavoris} {...actions} />
          <ListeAliments titre="Récents" aliments={recents} {...actions} />
          {!plats.length && !mesFavoris.length && !recents.length && (
            <p className="text-base text-muted-foreground">
              Tape au moins deux lettres pour chercher parmi {ALIMENTS_LISTE.length} aliments courants (valeurs de la table Ciqual). Tes aliments
              récents et favoris apparaîtront ici.
            </p>
          )}
        </>
      )}
      <Button variant="outline" onClick={() => ouvrir("produit")}>Créer un aliment</Button>
    </Panneau>
  );
}
