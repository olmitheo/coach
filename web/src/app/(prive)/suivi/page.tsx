import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Suivi" };

export default async function PageSuivi() {
  await exigerUtilisateur();
  return <EcranAVenir titre="Suivi" />;
}
