"use client";

import { useEffect, useMemo } from "react";
import { donneesDuJour } from "@/lib/calculs/jour";
import type { CompteAffiche } from "@/lib/horsligne/use-compte";
import { demandesSemaines, majSemaines } from "@/lib/sport/demandes";
import { donneesSport } from "@/lib/sport/ranger-sport";
import type { DonneesSport } from "@/lib/types";
import { garder } from "./garder";

/**
 * Le sport du compte, avec ses semaines à jour : elles suivent les séances notées, les tournois, les réglages et la pause.
 * L'écran montre le résultat tout de suite ; il est enregistré juste après. affiche : le lundi montré à l'écran.
 */
export function useSport(donnees: CompteAffiche | null, aujourdhui: string | null, affiche: string | null): DonneesSport | null {
  const calcul = useMemo(() => {
    if (!donnees?.profil || !aujourdhui || !affiche) return null;
    const { profil } = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
    const d = donneesSport(profil, donnees.sport);
    const plansSport = profil.sportReglages ? majSemaines(d, aujourdhui, affiche) : d.plansSport;
    return { compte: donnees.compte, d: { ...d, plansSport }, demandes: demandesSemaines(d.plansSport, plansSport, donnees.sport.semainesLe, aujourdhui) };
  }, [donnees, aujourdhui, affiche]);

  useEffect(() => {
    if (calcul?.demandes.length) void garder(calcul.compte, calcul.demandes);
  }, [calcul]);
  return calcul?.d ?? null;
}
