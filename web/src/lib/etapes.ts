"use client";

import { useEffect, useId, useState } from "react";

const CLE = "etapePanneau";
/** Cette ouverture de l'appli : après un rechargement, l'historique garde des étapes de panneaux qui n'existent plus */
const OUVERTURE = typeof window === "undefined" ? 0 : Date.now();
type Etat = { [CLE]?: { ouverture: number; de: string; profondeur: number } } | null;
/** de : l'appel de useEtapes() qui a noté l'étape. Deux peuvent vivre sur le même écran (accueil : la séance et les courses). */
const profondeurDe = (etat: Etat, de: string) => (etat?.[CLE]?.ouverture === OUVERTURE && etat[CLE].de === de ? etat[CLE].profondeur : 0);

/** Ce dont un panneau a besoin pour passer d'une étape à l'autre */
export type Navigation<E> = Pick<ReturnType<typeof useEtapes<E>>, "avancer" | "remplacer" | "reculer" | "fermer">;

/**
 * Les étapes d'un panneau (liste, puis quantité…). Chacune est une entrée de l'historique :
 * le geste retour du téléphone revient à l'étape d'avant, puis ferme le panneau, sans changer d'écran.
 */
export function useEtapes<E>() {
  const [pile, setPile] = useState<E[]>([]);
  const [profondeur, setProfondeur] = useState(0);
  const de = useId();

  useEffect(() => {
    const revenir = (evenement: PopStateEvent) => setProfondeur(profondeurDe(evenement.state as Etat, de));
    window.addEventListener("popstate", revenir);
    return () => window.removeEventListener("popstate", revenir);
  }, [de]);

  return {
    /** null : panneau fermé */
    etape: pile[profondeur - 1] ?? null,
    profondeur,
    avancer(etape: E) {
      window.history.pushState({ [CLE]: { ouverture: OUVERTURE, de, profondeur: profondeur + 1 } }, "");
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
