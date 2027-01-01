import { redirect } from "next/navigation";
import { Aujourdhui } from "@/components/aujourdhui/aujourdhui";
import { EntetePage } from "@/components/entete-page";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export default async function PageAujourdhui() {
  await exigerAccord();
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
