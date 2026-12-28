"use client";

import { useRef, useState } from "react";
import { CarteCreatine } from "@/components/repas/carte-creatine";
import { CarteJournee } from "@/components/repas/carte-journee";
import { CarteRepas } from "@/components/repas/carte-repas";
import { NavigationJour } from "@/components/repas/navigation-jour";
import { QuantiteAliment, type Quantite } from "@/components/repas/quantite-aliment";
import { RechercheAliment } from "@/components/repas/recherche-aliment";
import { useAujourdhui } from "@/lib/aujourdhui";
import { planDuJour } from "@/lib/calculs/calories";
import { donneesDuJour } from "@/lib/calculs/jour";
import { ordreSuivant } from "@/lib/calculs/journal";
import { REPAS, totalJour } from "@/lib/calculs/repas";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { useJourAncien } from "@/lib/donnees/use-jour-ancien";
import { useEtapes } from "@/lib/etapes";
import { useCompte } from "@/lib/horsligne/use-compte";
import type { Aliment, RepasId } from "@/lib/types";

const TITRES: Record<RepasId, string> = {
  petitdej: "Ajouter au petit-déjeuner", dejeuner: "Ajouter au déjeuner", collation: "Ajouter à la collation", diner: "Ajouter au dîner",
};
type Etape = { repas: RepasId; aliment?: Aliment };

/** serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Repas({ serveur }: { serveur?: DonneesProfil }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  const [choisi, setChoisi] = useState<string | null>(null); // null : aujourd'hui, même après minuit
  const { etape, profondeur, avancer, reculer, fermer } = useEtapes<Etape>();
  const { attente, message, enregistrer, effacerMessage } = useEnregistrer(donnees?.compte ?? "");
  const [recherche, setRecherche] = useState("");
  const ajoutEnCours = useRef(false);
  const jour = choisi ?? aujourdhui;
  const ancien = !!jour && !!donnees && jour < donnees.journalDepuis;
  const journalAncien = useJourAncien(ancien ? jour : null);
  if (!aujourdhui || !jour || !donnees?.profil) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const compte = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
  const { perso, poidsUnites, creatine } = donnees;
  const journal = ancien ? (journalAncien ?? {}) : donnees.journal;
  const duJour = journal[jour] ?? {};
  const suivant = REPAS.find((r) => !duJour[r.id]?.length)?.id;

  async function ajouter({ repas, aliment }: Required<Etape>, { grammes, portion }: Quantite) {
    if (ajoutEnCours.current || !jour) return; // deux touches rapides : un seul ajout
    ajoutEnCours.current = true;
    await enregistrer([{
      table: "lignes_repas", action: "poser", cle: crypto.randomUUID(),
      valeur: { jour, repas, ordre: ordreSuivant(duJour[repas] ?? []), aliment_id: aliment.id, mange: grammes, prevu: null, portion },
    }], "", fermer);
    ajoutEnCours.current = false;
  }

  return (
    <div className="flex flex-col gap-ecran">
      <NavigationJour jour={jour} aujourdhui={aujourdhui} changer={(j) => setChoisi(j === aujourdhui ? null : j)} />
      {ancien && !journalAncien ? (
        <p role="status" className="text-base text-muted-foreground">
          {journalAncien === null ? "Ce jour a plus de 60 jours : il faut Internet pour le lire." : "Lecture de ce jour…"}
        </p>
      ) : (
        <>
          {ancien && <p className="text-base text-muted-foreground">Ce jour a plus de 60 jours : tu peux le lire, pas le changer.</p>}
          <CarteJournee plan={planDuJour(compte, aujourdhui)} mange={totalJour({ journal, aliments: perso }, jour, "mange")} />
          {REPAS.map((r) => (
            <CarteRepas
              key={`${jour}|${r.id}`}
              compte={donnees.compte}
              jour={jour}
              repas={r}
              lignes={duJour[r.id] ?? []}
              perso={perso}
              suivant={r.id === suivant}
              lecture={ancien}
              ajouter={() => {
                effacerMessage();
                setRecherche("");
                avancer({ repas: r.id });
              }}
            />
          ))}
          {!ancien && jour <= aujourdhui && (
            <CarteCreatine
              compte={donnees.compte}
              suivie={creatine.suivie}
              prise={creatine.jours.includes(jour)}
              jour={jour}
              aujourdhui={aujourdhui}
            />
          )}
        </>
      )}
      {etape && !etape.aliment && (
        <RechercheAliment
          key={profondeur}
          titre={TITRES[etape.repas]}
          perso={perso}
          poidsUnites={poidsUnites}
          texte={recherche}
          chercher={setRecherche}
          choisir={(aliment) => avancer({ ...etape, aliment })}
          fermer={fermer}
        />
      )}
      {etape?.aliment && (
        <QuantiteAliment
          key={etape.aliment.id}
          aliment={etape.aliment}
          poidsUnites={poidsUnites}
          attente={attente}
          erreur={message.erreur}
          valider={(q) => ajouter(etape as Required<Etape>, q)}
          retour={reculer}
          fermer={fermer}
        />
      )}
    </div>
  );
}
