"use client";

import { Button } from "@/components/ui/button";

export function BoutonReessayer() {
  function reessayer() {
    // Hors ligne, l'adresse reste celle de la page demandée : on la recharge
    if (location.pathname === "/offline") location.replace("/");
    else location.reload();
  }

  return <Button onClick={reessayer}>Réessayer</Button>;
}
