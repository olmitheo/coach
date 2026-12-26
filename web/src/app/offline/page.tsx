import type { Metadata } from "next";
import { BoutonReessayer } from "@/components/bouton-reessayer";
import { EntetePage } from "@/components/entete-page";

export const metadata: Metadata = { title: "Pas de connexion" };

export default function PageHorsLigne() {
  return (
    <>
      <EntetePage titre="Pas de connexion" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Coach a besoin d’Internet pour afficher cette page. Vérifie ta connexion,
        puis réessaie.
      </p>
      <BoutonReessayer />
    </>
  );
}
