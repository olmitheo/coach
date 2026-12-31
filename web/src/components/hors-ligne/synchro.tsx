"use client";

import { useEffect } from "react";
import { useAujourdhui } from "@/lib/aujourdhui";
import { lireEtat, noterOuverture } from "@/lib/horsligne/magasin";
import { synchroniser } from "@/lib/horsligne/synchroniser";
import { synchroniserWhoopSiBesoin } from "@/lib/horsligne/synchroniser-whoop";
import { useProgrammerRappels } from "@/lib/notifications/use-programmer-rappels";
import { useTelephone } from "@/lib/horsligne/use-compte";
import { vider } from "@/lib/horsligne/vider";

const RELECTURE = 30_000; // pas plus d'une relecture du compte toutes les 30 secondes

/** Tient le téléphone et le compte à jour tant que l'appli est ouverte. N'affiche rien. */
export function Synchro({ horsLigne = false }: { horsLigne?: boolean }) {
  const aujourdhui = useAujourdhui();
  const { copie, file } = useTelephone();
  const compte = copie?.compte;
  useProgrammerRappels(horsLigne ? null : aujourdhui);
  const doute = file.some((e) => e.compte === compte && e.etat === "douteuse");

  useEffect(() => {
    if (!aujourdhui || horsLigne) return;
    let derniere = Date.now();
    const relire = () => void synchroniser(aujourdhui).then(() => synchroniserWhoopSiBesoin(aujourdhui));
    relire();
    const revenir = () => {
      if (document.visibilityState !== "visible" || Date.now() - derniere < RELECTURE) return;
      derniere = Date.now();
      relire();
    };
    document.addEventListener("visibilitychange", revenir);
    return () => document.removeEventListener("visibilitychange", revenir);
  }, [aujourdhui, horsLigne]);

  // Un envoi dont on n'est pas sûr : la lecture du compte tranche
  useEffect(() => {
    if (doute && aujourdhui && !horsLigne) void synchroniser(aujourdhui);
  }, [doute, aujourdhui, horsLigne]);

  useEffect(() => {
    if (horsLigne && aujourdhui && compte) void noterOuverture(compte, aujourdhui);
  }, [horsLigne, aujourdhui, compte]);

  // Ce qui attend : au retour du réseau, au retour dans l'appli, et toutes les 30 secondes
  useEffect(() => {
    if (!compte) return;
    const essayer = () => {
      if (document.visibilityState === "visible" && lireEtat().file.some((e) => e.compte === compte && e.etat === "attente")) void vider(compte);
    };
    essayer();
    const minuteur = setInterval(essayer, 30_000);
    window.addEventListener("online", essayer);
    document.addEventListener("visibilitychange", essayer);
    return () => {
      clearInterval(minuteur);
      window.removeEventListener("online", essayer);
      document.removeEventListener("visibilitychange", essayer);
    };
  }, [compte]);

  return null;
}
