import type { Metadata } from "next";
import { Installation } from "@/components/installation/installation";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export const metadata: Metadata = { title: "Installation" };

export default async function PageInstallation() {
  await exigerAccord();
  return <Installation donnees={await lireProfil()} />;
}
