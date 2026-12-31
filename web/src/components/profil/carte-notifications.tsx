"use client";

import { ContenuNotifications } from "@/components/profil/contenu-notifications";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useCompte } from "@/lib/horsligne/use-compte";

export function CarteNotifications({ serveur }: { serveur: DonneesProfil }) {
  const compte = useCompte(serveur);
  if (!compte?.profil) return <div className="h-40 rounded-carte bg-card" aria-hidden="true" />;
  return <ContenuNotifications compte={compte.compte} profil={compte.profil} />;
}
