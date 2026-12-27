import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EntetePage } from "@/components/entete-page";
import { FormulaireConnexion } from "@/components/formulaire-connexion";
import { buttonVariants } from "@/components/ui/button";
import { lireUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Connexion" };

export default async function PageConnexion() {
  if (await lireUtilisateur()) redirect("/");

  return (
    <>
      <EntetePage titre="Connexion" avecProfil={false} />
      <FormulaireConnexion />
      <Link href="/mot-de-passe-oublie" className={buttonVariants({ variant: "link" })}>
        Mot de passe oublié ?
      </Link>
    </>
  );
}
