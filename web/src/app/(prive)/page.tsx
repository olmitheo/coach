import { redirect } from "next/navigation";
import { Aujourdhui } from "@/components/aujourdhui/aujourdhui";
import { EntetePage } from "@/components/entete-page";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export default async function PageAujourdhui() {
  await exigerUtilisateur();
  const donnees = await lireProfil();
  // Un compte tout neuf commence par les questions
  if (!donnees.profil) redirect("/installation");
  return (
    <>
      <EntetePage titre="Aujourd’hui" />
      <Aujourdhui serveur={donnees} />
    </>
  );
}
