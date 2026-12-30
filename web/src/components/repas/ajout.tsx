import { useRef, useState } from "react";
import { ChoixBoisson } from "@/components/repas/choix-boisson";
import { ChoixComplement } from "@/components/repas/choix-complement";
import { EnregistrerPlat } from "@/components/repas/enregistrer-plat";
import { FormulaireProduit } from "@/components/repas/formulaire-produit";
import { QuantiteAliment, type Quantite } from "@/components/repas/quantite-aliment";
import { RechercheAliment } from "@/components/repas/recherche-aliment";
import { ScanProduit } from "@/components/scan/scan-produit";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { alimentDepuisProduit, produitDepuisAliment, type Produit, type TypeProduit } from "@/lib/aliments/produit";
import { avecRecent } from "@/lib/aliments/recents";
import { ordreSuivant } from "@/lib/calculs/journal";
import { REPAS } from "@/lib/calculs/noms-repas";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import type { useEtapes } from "@/lib/etapes";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { Aliment, LigneJournal, Plat, RepasId } from "@/lib/types";

const TITRES: Record<RepasId, string> = {
  petitdej: "Ajouter au petit-déjeuner", dejeuner: "Ajouter au déjeuner", collation: "Ajouter à la collation", diner: "Ajouter au dîner",
};
const PRODUIT_VIDE: Produit = { nom: "", marque: "", type: "aliment", kcal: null, p: null, g: null, l: null, portion: null, origine: "etiquette" };

export type Etape = { repas: RepasId } & (
  | { vue: "recherche" | "boissons" | "complements" | "plat" }
  /** type : ce que l'on cherchait, si le produit est à recopier */
  | { vue: "scan"; type?: TypeProduit }
  | { vue: "quantite"; aliment: Aliment }
  /** existant : l'aliment à corriger. Sans lui, un nouveau. */
  | { vue: "produit"; depart: Produit; existant?: Aliment }
);

type Props = {
  donnees: DonneesProfil;
  jour: string;
  lignes: LigneJournal[];
  etape: Etape;
  etapes: ReturnType<typeof useEtapes<Etape>>;
};

/** Le panneau d'ajout à un repas, étape par étape. À afficher avec une « key » par ouverture. */
export function Ajout({ donnees, jour, lignes, etape, etapes }: Props) {
  const { avancer, remplacer, reculer, fermer } = etapes;
  const { attente, message, enregistrer } = useEnregistrer(donnees.compte);
  const [recherche, setRecherche] = useState("");
  const enCours = useRef(false);
  const { perso, plats, favoris, recents, poidsUnites } = donnees;
  const { repas } = etape;
  const erreur = message.erreur;

  /** Deux touches rapides : un seul ajout */
  async function noter(demandes: DemandeHorsLigne[], apres: () => void) {
    if (enCours.current) return;
    enCours.current = true;
    await enregistrer(demandes, "", apres);
    enCours.current = false;
  }
  const premierOrdre = ordreSuivant(lignes);
  const ligne = (alimentId: string, mange: number, portion: string | null, rang = 0): DemandeHorsLigne => ({
    table: "lignes_repas", action: "poser", cle: crypto.randomUUID(),
    valeur: { jour, repas, ordre: premierOrdre + rang, aliment_id: alimentId, mange, prevu: null, portion },
  });
  const ajouter = (a: Aliment, q: Quantite) =>
    noter([
      ligne(a.id, q.grammes, q.portion),
      { table: "profils", action: "poser", cle: "recents", valeur: avecRecent(recents, { alimentId: a.id, unite: q.unite, nombre: q.nombre }) },
    ], fermer);
  const ajouterPlat = (p: Plat) =>
    noter(p.lignes.map((l, i) => ligne(l.alimentId, l.mange ?? 0, typeof l.portion === "string" ? l.portion : null, i)), fermer);

  function garderProduit(p: Produit, existant?: Aliment) {
    const aliment = alimentDepuisProduit(p, existant?.id ?? `u${crypto.randomUUID()}`, existant);
    const demandes: DemandeHorsLigne[] = [{ table: "aliments_perso", action: "poser", cle: aliment.id, valeur: aliment }];
    if (p.type === "complement" && !existant) demandes.push({ table: "favoris", action: "poser", cle: aliment.id, valeur: { ordre: 0 } }); // toujours sous la main
    // La taille corrigée ici remplace le poids d'unité réglé avant
    if (`${aliment.id}|portion` in poidsUnites) demandes.push(poidsSans(`${aliment.id}|portion`));
    void noter(demandes, () => (existant ? reculer() : remplacer({ repas, vue: "quantite", aliment })));
  }
  const poidsSans = (cle: string): DemandeHorsLigne => ({
    table: "profils", action: "poser", cle: "poidsUnites", valeur: Object.fromEntries(Object.entries(poidsUnites).filter(([c]) => c !== cle)),
  });

  const creer = (plus: Partial<Produit>) => avancer({ repas, vue: "produit", depart: { ...PRODUIT_VIDE, ...plus } });
  const actions = {
    recents, poidsUnites,
    choisir: (aliment: Aliment) => avancer({ repas, vue: "quantite", aliment }),
    ajouterVite: (a: Aliment, q: Quantite) => void ajouter(a, q),
  };

  switch (etape.vue) {
    case "recherche":
      return (
        <RechercheAliment
          titre={TITRES[repas]}
          perso={perso}
          plats={plats}
          favoris={favoris}
          erreur={erreur}
          texte={recherche}
          chercher={setRecherche}
          ajouterPlat={ajouterPlat}
          supprimerPlat={(p) => void noter([{ table: "plats", action: "supprimer", cle: p.id }], () => {})}
          ouvrir={(vue) => (vue === "produit" ? creer({ nom: recherche.trim() }) : avancer({ repas, vue }))}
          fermer={fermer}
          {...actions}
        />
      );
    case "scan":
      return (
        <ScanProduit
          perso={perso}
          connu={actions.choisir}
          trouve={(depart) => avancer({ repas, vue: "produit", depart })}
          recopier={(code, absent) => creer({ code, absent, type: etape.type ?? "aliment" })}
          retour={reculer}
          fermer={fermer}
        />
      );
    case "boissons":
      return <ChoixBoisson perso={perso} erreur={erreur} creer={(nom) => creer({ nom, type: "boisson" })} scanner={() => avancer({ repas, vue: "scan", type: "boisson" })} retour={reculer} fermer={fermer} {...actions} />;
    case "complements":
      return (
        <ChoixComplement
          perso={perso}
          erreur={erreur}
          creer={(sorte, nom) => creer({ nom, sorte, type: "complement" })}
          scanner={() => avancer({ repas, vue: "scan", type: "complement" })}
          retour={reculer}
          fermer={fermer}
          {...actions}
        />
      );
    case "produit": {
      const { existant, depart } = etape;
      return (
        <FormulaireProduit
          titre={existant ? "Corriger l’aliment" : depart.origine === "off" ? "Vérifier le produit" : "Créer un aliment"}
          depart={depart}
          bouton={existant ? "Enregistrer" : "Enregistrer et choisir la quantité"}
          attente={attente}
          erreur={erreur}
          valider={(p) => garderProduit(p, existant)}
          retour={reculer}
          fermer={fermer}
        />
      );
    }
    case "plat": {
      const mangees = lignes.filter((l) => l.mange && trouverAliment(l.alimentId, perso));
      return (
        <EnregistrerPlat
          nomRepas={REPAS.find((r) => r.id === repas)?.nom ?? ""}
          lignes={mangees}
          perso={perso}
          attente={attente}
          erreur={erreur}
          valider={(nom) => void noter([{
            table: "plats", action: "poser", cle: crypto.randomUUID(),
            valeur: { ordre: 0, nom, lignes: mangees.map((l) => ({ alimentId: l.alimentId, mange: l.mange, ...(l.portion ? { portion: l.portion } : {}) })) },
          }], fermer)}
          fermer={fermer}
        />
      );
    }
    case "quantite": {
      const mien = perso.find((a) => a.id === etape.aliment.id);
      const aliment = mien ?? etape.aliment;
      const favori = favoris.includes(aliment.id);
      return (
        <QuantiteAliment
          aliment={aliment}
          poidsUnites={poidsUnites}
          recents={recents}
          favori={favori}
          basculerFavori={() => void noter([favori
            ? { table: "favoris", action: "supprimer", cle: aliment.id }
            : { table: "favoris", action: "poser", cle: aliment.id, valeur: { ordre: 0 } }], () => {})}
          changerPoids={(unite, g) => {
            const cle = `${aliment.id}|${unite}`;
            const defaut = aliment.unites?.find((u) => u.cle === unite)?.g === g;
            void noter([defaut ? poidsSans(cle) : { table: "profils", action: "poser", cle: "poidsUnites", valeur: { ...poidsUnites, [cle]: g } }], () => {});
          }}
          modifier={mien && (() => avancer({ repas, vue: "produit", depart: produitDepuisAliment(mien), existant: mien }))}
          supprimer={mien && (() => void noter([
            // Caché, pas effacé : d'anciens repas l'utilisent peut-être, même hors de la copie du téléphone
            { table: "aliments_perso", action: "poser", cle: mien.id, valeur: { ...mien, supprime: true } },
            ...(favori ? [{ table: "favoris" as const, action: "supprimer" as const, cle: mien.id }] : []),
            { table: "profils", action: "poser", cle: "recents", valeur: recents.filter((r) => r.alimentId !== mien.id) },
          ], reculer))}
          attente={attente}
          erreur={erreur}
          valider={(q) => void ajouter(aliment, q)}
          retour={reculer}
          fermer={fermer}
        />
      );
    }
  }
}
