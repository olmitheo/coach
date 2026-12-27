import type { Metadata } from "next";
import { BoutonReessayer } from "@/components/bouton-reessayer";
import { Cadre } from "@/components/cadre";
import { EntetePage } from "@/components/entete-page";

export const metadata: Metadata = { title: "Pas de connexion" };

// Fabriquée pendant le build : le téléphone la garde, sans aucune donnée
export const dynamic = "force-static";

export default function PageHorsLigne() {
  return (
    <Cadre onglets rechargement>
      <EntetePage titre="Pas de connexion" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Coach a besoin d’Internet pour afficher cette page. Vérifie ta connexion,
        puis réessaie.
      </p>
      <BoutonReessayer />
    </Cadre>
  );
}
