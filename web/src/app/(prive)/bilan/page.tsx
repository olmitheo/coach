import type { Metadata } from "next";
import { Bilan } from "@/components/bilan/bilan";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Bilan de la semaine" };

export default async function PageBilan() {
  await exigerUtilisateur();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Bilan de la semaine" retour={{ href: "/suivi", nom: "Suivi" }} avecProfil={false} />
      {donnees.profil ? <Bilan serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
