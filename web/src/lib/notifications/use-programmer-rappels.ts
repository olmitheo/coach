"use client";

import { useEffect } from "react";
import { compteRelu } from "@/lib/horsligne/synchroniser";
import { useTelephone } from "@/lib/horsligne/use-compte";

const PAUSE = 3000; // plusieurs changements de suite : un seul envoi

/** Tant que l'appli est ouverte : après chaque changement, les rappels suivent. aujourdhui null : rien (hors ligne). */
export function useProgrammerRappels(aujourdhui: string | null) {
  const { copie, file } = useTelephone();
  const compte = copie?.compte;
  const active = !!copie?.profil?.notifications?.active;

  useEffect(() => {
    if (!active || !compte || !aujourdhui) return;
    void import("./telephone").then((m) => m.rafraichirAbonnement(compte)).catch(() => {});
  }, [active, compte, aujourdhui]);

  useEffect(() => {
    if (!active || !aujourdhui) return;
    const minuteur = setTimeout(() => {
      // Une vieille copie remettrait un rappel pour ce qui est déjà fait ailleurs
      if (compteRelu() && navigator.onLine) void import("./programmer").then((m) => m.programmerRappels(aujourdhui)).catch(() => {});
    }, PAUSE);
    return () => clearTimeout(minuteur);
  }, [active, aujourdhui, copie, file]);
}
