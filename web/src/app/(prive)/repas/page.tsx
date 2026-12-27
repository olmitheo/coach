import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Repas" };

export default async function PageRepas() {
  await exigerUtilisateur();
  return <EcranAVenir titre="Repas" />;
}
