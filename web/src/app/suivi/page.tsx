import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";

export const metadata: Metadata = { title: "Suivi" };

export default function PageSuivi() {
  return <EcranAVenir titre="Suivi" />;
}
