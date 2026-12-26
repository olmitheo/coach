"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

export function FournisseurPwa({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={process.env.NODE_ENV === "development"}
      cacheOnNavigation={false} // aucune page visitée dans le cache
      reloadOnOnline={false} // ne pas perdre une saisie au retour du réseau
    >
      {children}
    </SerwistProvider>
  );
}
