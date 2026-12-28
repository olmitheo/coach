"use client";

import { useState } from "react";
import { Ajout, type Etape } from "@/components/repas/ajout";
import { CarteCreatine } from "@/components/repas/carte-creatine";
import { CarteJournee } from "@/components/repas/carte-journee";
import { CarteRepas } from "@/components/repas/carte-repas";
import { NavigationJour } from "@/components/repas/navigation-jour";
import { useAujourdhui } from "@/lib/aujourdhui";
import { planDuJour } from "@/lib/calculs/calories";
import { donneesDuJour } from "@/lib/calculs/jour";
import { REPAS, totalJour } from "@/lib/calculs/repas";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useJourAncien } from "@/lib/donnees/use-jour-ancien";
import { useEtapes } from "@/lib/etapes";
import { useCompte } from "@/lib/horsligne/use-compte";


/** serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Repas({ serveur }: { serveur?: DonneesProfil }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  const [choisi, setChoisi] = useState<string | null>(null); // null : aujourd'hui, même après minuit
  const etapes = useEtapes<Etape>();
  const { etape } = etapes;
  const [ouverture, setOuverture] = useState(0); // un panneau neuf à chaque ouverture
  const jour = choisi ?? aujourdhui;
  const ancien = !!jour && !!donnees && jour < donnees.journalDepuis;
  const journalAncien = useJourAncien(ancien ? jour : null);
  if (!aujourdhui || !jour || !donnees?.profil) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const compte = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
  const { perso, creatine } = donnees;
  const journal = ancien ? (journalAncien ?? {}) : donnees.journal;
  const duJour = journal[jour] ?? {};
  const suivant = REPAS.find((r) => !duJour[r.id]?.length)?.id;

  function ouvrir(premiere: Etape) {
    setOuverture(ouverture + 1);
    etapes.avancer(premiere);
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
              ajouter={() => ouvrir({ repas: r.id, vue: "recherche" })}
              garderPlat={() => ouvrir({ repas: r.id, vue: "plat" })}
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
      {etape && (
        <Ajout key={ouverture} donnees={donnees} jour={jour} lignes={duJour[etape.repas] ?? []} etape={etape} etapes={etapes} />
      )}
    </div>
  );
}
