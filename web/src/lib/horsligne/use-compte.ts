"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { appliquer } from "./appliquer";
import { etatServeur, garderCopie, lireEtat, suivre } from "./magasin";

export const useTelephone = () => useSyncExternalStore(suivre, lireEtat, etatServeur);

export type CompteAffiche = DonneesProfil & { ouvertures: string[] };

/**
 * Le compte à afficher : la lecture la plus récente (page du serveur ou copie du téléphone),
 * plus ce qui n'est pas encore dedans. null tant que le téléphone n'est pas lu.
 */
export function useCompte(serveur?: DonneesProfil): CompteAffiche | null {
  const { pret, copie, file, ouvertures } = useTelephone();
  useEffect(() => {
    if (serveur) void garderCopie(serveur);
  }, [serveur]);
  return useMemo(() => {
    if (!pret) return null;
    const lue = copie && (!serveur || (copie.compte === serveur.compte && copie.lueLe > serveur.lueLe)) ? copie : serveur;
    if (!lue) return null;
    return { ...appliquer(lue, file), ouvertures: ouvertures.filter((o) => o.compte === lue.compte).map((o) => o.jour) };
  }, [pret, copie, file, ouvertures, serveur]);
}
