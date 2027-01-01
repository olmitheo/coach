import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { ReglagesSport } from "@/components/sport/reglages/reglages-sport";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export const metadata: Metadata = { title: "Mon sport" };

export default async function PageReglagesSport() {
  await exigerAccord();
  const donnees = await lireProfil();
  return (
    <>
      <EntetePage titre="Mon sport" sousTitre="Ce qui construit ta semaine" retour={{ href: "/sport", nom: "Sport" }} avecProfil={false} />
      {donnees.profil ? <ReglagesSport serveur={donnees} /> : <InviteInstallation />}
    </>
  );
}
