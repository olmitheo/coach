"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { cn } from "cn";
import { ContenuEtape } from "@/components/installation/contenu-etape";
import { Button, buttonVariants } from "@/components/ui/button";
import { titresEtape } from "@/lib/titres-etapes";
import { lireEtape, type Brouillon, type Etape, type Reponses } from "@/lib/calculs/questions";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";

type Props = {
  etape: Etape;
  numero: number;
  total: number;
  nouveau: boolean;
  donnees: DonneesProfil;
  brouillon: Brouillon;
  aujourdhui: string;
  attente: boolean;
  panne: string | null;
  onBrouillon: (b: Brouillon) => void;
  onRetour?: () => void;
  onModifier: () => void;
  onContinuer: (b: Brouillon) => void;
};

function lireReponses(formulaire: HTMLFormElement): Reponses {
  const reponses: Reponses = {};
  const champs = new FormData(formulaire);
  for (const cle of new Set(champs.keys())) reponses[cle] = champs.getAll(cle).map(String);
  return reponses;
}

export function FormulaireEtape(p: Props) {
  const { etape, brouillon, aujourdhui, nouveau } = p;
  const [depart] = useState(brouillon); // une réponse tapée puis corrigée repart toujours d'ici
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [titre, sousTitre] = titresEtape(etape, brouillon.objectif);
  const recap = etape === "recap";

  const lire = (formulaire: HTMLFormElement) =>
    recap ? { brouillon, erreurs: [] } : lireEtape(etape, depart, lireReponses(formulaire), aujourdhui);

  function continuer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const lu = lire(evenement.currentTarget);
    p.onBrouillon(lu.brouillon);
    setErreurs(lu.erreurs);
    if (!lu.erreurs.length) p.onContinuer(lu.brouillon);
  }

  return (
    <form
      noValidate
      onSubmit={continuer}
      // Gardé à chaque frappe : le geste retour ne perd rien
      onChange={(evenement) => {
        setErreurs([]);
        p.onBrouillon(lire(evenement.currentTarget).brouillon);
      }}
      className="flex flex-col gap-ecran"
    >
      <header className="flex min-h-11 items-center gap-1">
        {p.onRetour && (
          <Button type="button" variant="ghost" size="icon" aria-label="Retour" className="-ml-3" onClick={p.onRetour}>
            <ChevronLeft className="size-6" />
          </Button>
        )}
        <p className="text-base text-muted-foreground">
          {recap ? "Dernière étape" : `Étape ${p.numero} sur ${p.total}`}
        </p>
      </header>

      <div className="flex flex-col gap-1.5">
        <h1 id="titre-etape" tabIndex={-1} className="text-2xl leading-tight font-semibold tracking-tight outline-none">
          {titre}
        </h1>
        {sousTitre && <p className="text-base text-muted-foreground">{sousTitre}</p>}
      </div>

      <div className="flex flex-col gap-ecran">
        <ContenuEtape etape={etape} brouillon={brouillon} donnees={p.donnees} aujourdhui={aujourdhui} />
      </div>

      <div role="alert" className="text-base font-medium text-destructive empty:hidden">
        {[...erreurs, ...(p.panne ? [p.panne] : [])].map((erreur) => <p key={erreur}>{erreur}</p>)}
      </div>

      <div className="flex flex-col gap-2.5">
        <Button type="submit" disabled={p.attente} className="h-12 text-base">
          {p.attente ? "Un instant…" : !recap ? "Continuer" : nouveau ? "Commencer" : "Enregistrer"}
        </Button>
        {recap && (
          <Button type="button" variant="outline" disabled={p.attente} onClick={p.onModifier}>
            Modifier mes réponses
          </Button>
        )}
        {!nouveau && (
          <Link href="/profil" replace className={cn(buttonVariants({ variant: "ghost" }))}>
            Annuler
          </Link>
        )}
      </div>
    </form>
  );
}
