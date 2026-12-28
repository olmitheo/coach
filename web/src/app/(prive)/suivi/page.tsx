import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { Suivi } from "@/components/suivi/suivi";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Suivi" };

export default async function PageSuivi() {
  await exigerUtilisateur();
  const { compte, profil, pesees, flamme } = await lireProfil();
  return (
    <>
      <EntetePage titre="Suivi" sousTitre="Ton poids et ta régularité" />
      {profil ? <Suivi compte={compte} profil={profil} pesees={pesees} flamme={flamme} /> : <InviteInstallation />}
    </>
  );
}
