"use client";

import { ContenuWhoop } from "@/components/profil/contenu-whoop";
import { useAujourdhui } from "@/lib/aujourdhui";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useCompte } from "@/lib/horsligne/use-compte";
import type { RetourWhoop } from "@/lib/retour-whoop";

/** Le Whoop dans le Profil. retour : la réponse de la page de Whoop, juste après « Autoriser ». */
export function CarteWhoop({ serveur, retour }: { serveur: DonneesProfil; retour?: RetourWhoop }) {
  const compte = useCompte(serveur);
  const aujourdhui = useAujourdhui();
  if (!compte?.profil || !aujourdhui) return <div className="h-48 rounded-carte bg-card" aria-hidden="true" />;
  return <ContenuWhoop compte={compte.compte} profil={compte.profil} etat={compte.whoopEtat} aujourdhui={aujourdhui} retour={retour} />;
}
