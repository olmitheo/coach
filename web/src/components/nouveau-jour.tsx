"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAujourdhui } from "@/lib/aujourdhui";
import { avancerLeJour } from "@/lib/donnees/avancer-le-jour";

/** Fait avancer le compte à l'ouverture de l'appli, puis à chaque nouveau jour. N'affiche rien. */
export function NouveauJour() {
  const aujourdhui = useAujourdhui();
  const router = useRouter();
  useEffect(() => {
    if (!aujourdhui) return;
    avancerLeJour(aujourdhui)
      .then((change) => change && router.refresh())
      .catch(() => {}); // sans réseau : refait à la prochaine ouverture, l'écran montre déjà le bon jour
  }, [aujourdhui, router]);
  return null;
}
