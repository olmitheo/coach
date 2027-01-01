import type { ReactNode } from "react";
import { Cadre } from "@/components/cadre";
import { AvecAccord } from "@/components/avec-accord";
import { EtatEnvoi } from "@/components/hors-ligne/etat-envoi";
import { Synchro } from "@/components/hors-ligne/synchro";

// La connexion est vérifiée dans chaque page, pas ici : Next.js ne relance pas
// la mise en page à chaque changement d'onglet.
export default function MiseEnPagePrivee({ children }: { children: ReactNode }) {
  return (
    <Cadre onglets>
      <AvecAccord>
        <Synchro />
        <EtatEnvoi />
      </AvecAccord>
      {children}
    </Cadre>
  );
}
