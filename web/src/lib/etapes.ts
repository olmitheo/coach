"use client";

import { useEffect, useState } from "react";

const CLE = "etapePanneau";

/**
 * Les étapes d'un panneau (liste, puis quantité…). Chacune est une entrée de l'historique :
 * le geste retour du téléphone revient à l'étape d'avant, puis ferme le panneau, sans changer d'écran.
 */
export function useEtapes<E>() {
  const [pile, setPile] = useState<E[]>([]);
  const [profondeur, setProfondeur] = useState(0);

  useEffect(() => {
    const revenir = (evenement: PopStateEvent) => setProfondeur(Number(evenement.state?.[CLE] ?? 0));
    window.addEventListener("popstate", revenir);
    return () => window.removeEventListener("popstate", revenir);
  }, []);

  return {
    /** null : panneau fermé */
    etape: pile[profondeur - 1] ?? null,
    profondeur,
    avancer(etape: E) {
      window.history.pushState({ [CLE]: profondeur + 1 }, "");
      setPile([...pile.slice(0, profondeur), etape]);
      setProfondeur(profondeur + 1);
    },
    /** Une autre étape à la place de celle-ci : « retour » ne repassera pas par elle */
    remplacer: (etape: E) => setPile([...pile.slice(0, profondeur - 1), etape]),
    reculer: () => window.history.back(),
    fermer() {
      if (profondeur) window.history.go(-profondeur);
    },
  };
}
