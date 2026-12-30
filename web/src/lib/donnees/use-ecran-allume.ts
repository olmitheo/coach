"use client";

import { useEffect } from "react";

/** L'écran du téléphone reste allumé, s'il le permet. Le verrou se perd quand l'appli passe derrière : il est repris au retour. */
export function useEcranAllume() {
  useEffect(() => {
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    async function garder() {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      try {
        const nouveau = await navigator.wakeLock.request("screen");
        if (fini) void nouveau.release();
        else verrou = nouveau;
      } catch {} // batterie faible, ou refusé : la séance marche quand même
    }
    void garder();
    document.addEventListener("visibilitychange", garder);
    return () => {
      fini = true;
      document.removeEventListener("visibilitychange", garder);
      void verrou?.release().catch(() => {});
    };
  }, []);
}
