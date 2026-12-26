import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";

export const metadata: Metadata = { title: "Repas" };

export default function PageRepas() {
  return <EcranAVenir titre="Repas" />;
}
