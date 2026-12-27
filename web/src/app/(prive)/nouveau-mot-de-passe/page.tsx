import type { Metadata } from "next";
import { EntetePage } from "@/components/entete-page";
import { FormulaireMotDePasse } from "@/components/formulaire-mot-de-passe";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function PageNouveauMotDePasse() {
  const { email } = await exigerUtilisateur();

  return (
    <>
      <EntetePage titre="Nouveau mot de passe" />
      <FormulaireMotDePasse email={email} />
    </>
  );
}
