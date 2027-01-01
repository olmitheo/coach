import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Repas } from "@/components/repas/repas";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export const metadata: Metadata = { title: "Repas" };

export default async function PageRepas() {
  await exigerAccord();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Repas" />
      {donnees.profil ? <Repas serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
