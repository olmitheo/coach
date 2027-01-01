import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Suivi } from "@/components/suivi/suivi";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export const metadata: Metadata = { title: "Suivi" };

export default async function PageSuivi() {
  await exigerAccord();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Suivi" sousTitre="Ton poids et ta régularité" />
      {donnees.profil ? <Suivi serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
