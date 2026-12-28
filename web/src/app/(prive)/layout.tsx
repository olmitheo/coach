import type { ReactNode } from "react";
import { Cadre } from "@/components/cadre";
import { NouveauJour } from "@/components/nouveau-jour";

// La connexion est vérifiée dans chaque page, pas ici : Next.js ne relance pas
// la mise en page à chaque changement d'onglet.
export default function MiseEnPagePrivee({ children }: { children: ReactNode }) {
  return (
    <Cadre onglets>
      <NouveauJour />
      {children}
    </Cadre>
  );
}
