import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Suivi } from "@/components/suivi/suivi";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Suivi" };

export default async function PageSuivi() {
  await exigerUtilisateur();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Suivi" sousTitre="Ton poids et ta régularité" />
      {donnees.profil ? <Suivi serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
