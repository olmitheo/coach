"use client";

import { useSyncExternalStore } from "react";
import { momentLocal } from "@/lib/calculs/dates";

function suivreLeJour(prevenir: () => void) {
  // L'appli reste ouverte la nuit : on revérifie quand elle revient à l'écran, et chaque minute
  const minuteur = setInterval(prevenir, 60_000);
  document.addEventListener("visibilitychange", prevenir);
  return () => {
    clearInterval(minuteur);
    document.removeEventListener("visibilitychange", prevenir);
  };
}

const lireLeJour = () =>
  momentLocal(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone).jour;

/** Le jour qu'il est sur ce téléphone (« 2026-12-28 »). null tant que la page n'est pas affichée : le serveur vit en heure UTC. */
export function useAujourdhui(): string | null {
  return useSyncExternalStore(suivreLeJour, lireLeJour, () => null);
}
