import type { Metadata } from "next";
import { EcranAVenir } from "@/components/ecran-a-venir";

export const metadata: Metadata = { title: "Sport" };

export default function PageSport() {
  return <EcranAVenir titre="Sport" />;
}
