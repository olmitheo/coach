import type { Metadata } from "next";
import { ChoixTheme } from "@/components/choix-theme";
import { EntetePage } from "@/components/entete-page";

export const metadata: Metadata = { title: "Profil" };

export default function PageProfil() {
  return (
    <>
      <EntetePage titre="Profil" avecProfil={false} />
      <ChoixTheme />
    </>
  );
}
