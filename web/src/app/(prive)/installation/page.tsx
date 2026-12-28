import type { Metadata } from "next";
import { Installation } from "@/components/installation/installation";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Installation" };

export default async function PageInstallation() {
  await exigerUtilisateur();
  return <Installation donnees={await lireProfil()} />;
}
