import type { Metadata } from "next";
import { ChoixTheme } from "@/components/choix-theme";
import { EntetePage } from "@/components/entete-page";
import { SectionCompte } from "@/components/section-compte";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Profil" };

export default async function PageProfil() {
  const { email } = await exigerUtilisateur();

  return (
    <>
      <EntetePage titre="Profil" avecProfil={false} />
      <SectionCompte email={email} />
      <ChoixTheme />
    </>
  );
}
