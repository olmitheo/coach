"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ajouter } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";
import { demandeBrouillon } from "@/lib/sport/seance-en-cours";
import type { SeanceEnCours } from "@/lib/types";
import { envoyer } from "./envoyer";

type Brouillon = SeanceEnCours["donnees"];
const PAUSE = 1500; // on n'envoie pas chaque chiffre tapé

/**
 * La séance en cours, modifiable. Chaque changement est écrit tout de suite dans le téléphone,
 * puis envoyé après une courte pause, ou dès que l'appli passe en arrière-plan.
 */
export function useBrouillon(compte: string, enCours: SeanceEnCours) {
  /** Ce qui n'est pas encore écrit : deux touches rapides ne se perdent pas */
  const recent = useRef<Brouillon | null>(null);
  const [affiche, setAffiche] = useState<Brouillon | null>(null);
  const [erreur, setErreur] = useState<string>();
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);

  const partir = useCallback(() => {
    if (!minuterie.current) return;
    clearTimeout(minuterie.current);
    minuterie.current = null;
    void vider(compte);
  }, [compte]);
  useEffect(() => {
    const cacher = () => document.visibilityState === "hidden" && partir();
    document.addEventListener("visibilitychange", cacher);
    return () => {
      document.removeEventListener("visibilitychange", cacher);
      partir();
    };
  }, [partir]);

  async function changer(modifier: (b: Brouillon) => Brouillon) {
    const nouveau = modifier(recent.current ?? enCours.donnees);
    recent.current = nouveau;
    setAffiche(nouveau);
    try {
      await ajouter(compte, [demandeBrouillon(enCours.id, nouveau)]);
      if (minuterie.current) clearTimeout(minuterie.current);
      minuterie.current = setTimeout(partir, PAUSE);
      setErreur(undefined);
      if (recent.current !== nouveau) return;
      recent.current = null; // le téléphone l'a : l'écran le relit de là
      setAffiche(null);
    } catch {
      // Le téléphone ne peut rien garder : il faut Internet
      setErreur((await envoyer(compte, [demandeBrouillon(enCours.id, nouveau)])) ?? undefined);
    }
  }
  return { brouillon: affiche ?? enCours.donnees, changer, erreur };
}
