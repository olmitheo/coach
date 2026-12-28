import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Repas } from "@/components/repas/repas";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Repas" };

export default async function PageRepas() {
  await exigerUtilisateur();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Repas" />
      {donnees.profil ? <Repas serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
