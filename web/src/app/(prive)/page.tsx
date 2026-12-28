import { redirect } from "next/navigation";
import { EcranAVenir } from "@/components/ecran-a-venir";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export default async function PageAujourdhui() {
  await exigerUtilisateur();
  // Un compte tout neuf commence par les questions
  if (!(await lireProfil()).profil) redirect("/installation");
  return <EcranAVenir titre="Aujourd’hui" />;
}
