import type { Metadata } from "next";
import { Cadre } from "@/components/cadre";
import { EcranHorsLigne } from "@/components/hors-ligne/ecran-hors-ligne";

export const metadata: Metadata = { title: "Hors ligne" };

// Fabriquée pendant le build : le téléphone la garde, sans aucune donnée
export const dynamic = "force-static";

export default function PageHorsLigne() {
  return (
    <Cadre onglets rechargement>
      <EcranHorsLigne />
    </Cadre>
  );
}
