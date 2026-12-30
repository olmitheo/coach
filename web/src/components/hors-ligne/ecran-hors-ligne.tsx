"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { Aujourdhui } from "@/components/aujourdhui/aujourdhui";
import { EntetePage } from "@/components/entete-page";
import { BandeauHorsLigne } from "@/components/hors-ligne/bandeau-hors-ligne";
import { EtatEnvoi } from "@/components/hors-ligne/etat-envoi";
import { SansCopie } from "@/components/hors-ligne/sans-copie";
import { Synchro } from "@/components/hors-ligne/synchro";
import { PlanEtReponses } from "@/components/profil/plan-et-reponses";
import { ReglagesSport } from "@/components/sport/reglages/reglages-sport";
import { Sport } from "@/components/sport/sport";
import { Suivi } from "@/components/suivi/suivi";
import { useCheminReel } from "@/lib/chemin-reel";
import { useCompte } from "@/lib/horsligne/use-compte";

// À part : la table des aliments est lourde, les autres écrans n'en ont pas besoin
const Repas = dynamic(() => import("@/components/repas/repas").then((m) => m.Repas));
const Bilan = dynamic(() => import("@/components/bilan/bilan").then((m) => m.Bilan));

const ECRANS: Record<string, ReactNode> = {
  "/": (
    <>
      <EntetePage titre="Aujourd’hui" rechargement />
      <Aujourdhui rechargement />
    </>
  ),
  "/repas": (
    <>
      <EntetePage titre="Repas" rechargement />
      <Repas />
    </>
  ),
  "/sport": (
    <>
      <EntetePage titre="Sport" sousTitre="Ta semaine, jour par jour" rechargement />
      <Sport rechargement />
    </>
  ),
  "/sport/reglages": (
    <>
      <EntetePage titre="Mon sport" sousTitre="Sans Internet, seules tes charges et allures se changent" retour={{ href: "/sport", nom: "Sport" }} avecProfil={false} rechargement />
      <ReglagesSport rechargement />
    </>
  ),
  "/suivi": (
    <>
      <EntetePage titre="Suivi" sousTitre="Ton poids et ta régularité" rechargement />
      <Suivi rechargement />
    </>
  ),
  "/bilan": (
    <>
      <EntetePage titre="Bilan de la semaine" retour={{ href: "/suivi", nom: "Suivi" }} avecProfil={false} rechargement />
      <Bilan />
    </>
  ),
  "/profil": (
    <>
      <EntetePage titre="Profil" sousTitre="Tes réglages se changent avec Internet" avecProfil={false} />
      <PlanEtReponses lecture />
    </>
  ),
};

/**
 * L'écran demandé, avec la copie du téléphone. Seulement à la place d'une vraie page : là, c'est le service worker
 * qui a servi /offline, avec sa protection stricte (voir sw.ts). À l'adresse /offline, aucune donnée.
 */
export function EcranHorsLigne() {
  const chemin = useCheminReel();
  const compte = useCompte();
  const ecran = chemin && ECRANS[chemin];
  if (!ecran || !compte?.profil) return <SansCopie />;
  return (
    <>
      <Synchro horsLigne />
      <BandeauHorsLigne compte={compte.compte} lueLe={compte.lueLe} />
      <EtatEnvoi horsLigne />
      {ecran}
    </>
  );
}
