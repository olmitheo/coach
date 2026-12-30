"use client";

import { useEffect, useMemo } from "react";
import { heureDuTelephone } from "@/lib/aujourdhui";
import { donneesDuJour } from "@/lib/calculs/jour";
import type { CompteAffiche } from "@/lib/horsligne/use-compte";
import type { Quand } from "@/lib/menus/base";
import { demandesAuto } from "@/lib/menus/demandes";
import { hasardDe } from "@/lib/menus/hasard";
import { majMenus } from "@/lib/menus/semaine";
import type { DonneesMenus } from "@/lib/types";
import { garder } from "./garder";

/** Le moment, pour les calculs des menus. graine : la même donne les mêmes plats. */
export const quandMenus = (jour: string, graine: string): Quand => ({ jour, heure: heureDuTelephone(), hasard: hasardDe(graine) });

/**
 * Le compte avec ses menus à jour : la semaine est créée si besoin, et suit l'objectif, les refus et les allergies.
 * L'écran montre le résultat tout de suite ; il est enregistré juste après.
 */
export function useMenus(donnees: CompteAffiche | null, aujourdhui: string | null): DonneesMenus | null {
  const calcul = useMemo(() => {
    if (!donnees?.profil || !aujourdhui) return null;
    const { profil, pesees } = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
    const { journal, perso, poidsUnites, menus: avant, menusLe, compte } = donnees;
    const d: DonneesMenus = { profil, pesees, journal, aliments: perso, poidsUnites, menus: avant };
    const { change, menus } = majMenus(d, quandMenus(aujourdhui, `${compte}|${aujourdhui}`));
    return { compte, d: { ...d, menus }, demandes: change ? demandesAuto(avant, menus, menusLe, aujourdhui) : [] };
  }, [donnees, aujourdhui]);

  useEffect(() => {
    if (calcul?.demandes.length) void garder(calcul.compte, calcul.demandes);
  }, [calcul]);
  return calcul?.d ?? null;
}
