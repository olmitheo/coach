import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Sport } from "@/components/sport/sport";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Sport" };

export default async function PageSport() {
  await exigerUtilisateur();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Sport" sousTitre="Ta semaine, jour par jour" />
      {donnees.profil ? <Sport serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
