"use client";

import { useEffect, useState } from "react";
import type { EtatFormulaire } from "@/lib/compte";
import { appliquer } from "@/lib/horsligne/appliquer";
import { ajouter, lireEtat } from "@/lib/horsligne/magasin";
import { vider } from "@/lib/horsligne/vider";
import { demandesSansWhoop } from "@/lib/sport/importer-whoop";
import { synchroniser } from "@/lib/horsligne/synchroniser";
import { synchroniserWhoop } from "@/lib/horsligne/synchroniser-whoop";
import type { RetourWhoop } from "@/lib/retour-whoop";
import { changerProfil } from "./changer-profil";
import { demanderWhoop } from "./demander-whoop";

const RETOURS: Record<RetourWhoop, EtatFormulaire> = {
  connecte: { succes: "Whoop relié. Récupération de tes données…" },
  annule: { erreur: "Connexion à Whoop annulée." },
  expire: { erreur: "La demande a expiré. Recommence." },
  refuse: { erreur: "Connexion refusée : recommence depuis ce bouton." },
  erreur: { erreur: "Whoop n’a pas pu finir la connexion. Réessaie dans un moment." },
};

/** Une autorisation à redonner s'affiche déjà dans la carte : ne pas dire en plus que tout est à jour */
const apresSynchro = (erreur: string | null, succes: string): EtatFormulaire =>
  erreur ? { erreur } : lireEtat().copie?.whoopEtat?.aRenouveler ? {} : { succes };

/** Relier, mettre à jour et déconnecter Whoop depuis le Profil. retour : ce que la page de Whoop vient de répondre. */
export function useWhoop(compte: string, aujourdhui: string, retour?: RetourWhoop) {
  const [occupe, setOccupe] = useState<"relier" | "maj" | "deconnecter" | null>(retour === "connecte" ? "maj" : null);
  const [message, setMessage] = useState<EtatFormulaire>(retour ? RETOURS[retour] : {});

  useEffect(() => {
    if (!retour) return;
    // Recharger la page ne doit pas redire le message
    window.history.replaceState(null, "", window.location.pathname);
    if (retour !== "connecte") return;
    void synchroniserWhoop(compte, aujourdhui).then((erreur) => {
      setMessage(apresSynchro(erreur, "Whoop relié. Tes données sont à jour."));
      setOccupe(null);
    });
  }, [retour, compte, aujourdhui]);

  // Revenu en arrière depuis la page de Whoop : le bouton doit remarcher
  useEffect(() => {
    const revenir = (e: PageTransitionEvent) => e.persisted && setOccupe(null);
    window.addEventListener("pageshow", revenir);
    return () => window.removeEventListener("pageshow", revenir);
  }, []);

  /** accord : la case vient d'être cochée. Sans elle, le serveur vérifie l'accord déjà donné. */
  async function relier(accord?: true) {
    setOccupe("relier");
    setMessage({});
    const reponse = await demanderWhoop(compte, "connecter", accord);
    if (typeof reponse !== "string" && reponse.url) return window.location.assign(reponse.url); // la page de Whoop
    setMessage({ erreur: typeof reponse === "string" ? reponse : "Ça n’a pas marché. Réessaie dans un instant." });
    setOccupe(null);
  }

  async function mettreAJour() {
    setOccupe("maj");
    setMessage({});
    const erreur = await synchroniserWhoop(compte, aujourdhui);
    setMessage(apresSynchro(erreur, "Tes données Whoop sont à jour."));
    setOccupe(null);
  }

  async function deconnecter() {
    setOccupe("deconnecter");
    setMessage({});
    const reponse = await demanderWhoop(compte, "deconnecter");
    if (typeof reponse === "string") setMessage({ erreur: reponse });
    else {
      // Par la file du téléphone : même si l'appli se ferme maintenant, les séances venues de Whoop partiront
      const { copie, file } = lireEtat();
      const sansWhoop = copie?.compte === compte && copie.profil ? demandesSansWhoop({ profil: copie.profil, sport: appliquer(copie, file).sport }) : [];
      if (sansWhoop.length) await ajouter(compte, sansWhoop).then(() => vider(compte)).catch(() => {});
      const erreur = await changerProfil(compte, (p) => ({ ...p, depenseWhoop: undefined }));
      await synchroniser(aujourdhui);
      setMessage(
        erreur ? { erreur: `Whoop est déconnecté, mais ta dépense mesurée est restée. ${erreur}` }
        : reponse.retire ? { succes: "Whoop déconnecté. Ses données sont effacées de ton compte." }
        : { succes: "Tes données Whoop sont effacées d’ici. Whoop n’a pas répondu : retire aussi l’accès de Coach dans l’appli Whoop." },
      );
    }
    setOccupe(null);
  }

  return { occupe, message, relier, mettreAJour, deconnecter };
}
