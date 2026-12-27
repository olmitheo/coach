import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Sport" };

export default async function PageSport() {
  await exigerUtilisateur();
  return <EcranAVenir titre="Sport" />;
}
