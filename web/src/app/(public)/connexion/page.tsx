import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LienPolitique } from "@/components/confidentialite/lien-politique";
import { EntetePage } from "@/components/entete-page";
import { MessageFormulaire } from "@/components/message-formulaire";
import { FormulaireConnexion } from "@/components/formulaire-connexion";
import { buttonVariants } from "@/components/ui/button";
import { lireUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Connexion" };

const DEPART: Record<string, string> = {
  supprime: "Ton compte et toutes tes données sont supprimés.",
  "supprime-sauf-whoop": "Ton compte et toutes tes données sont supprimés. Whoop n’a pas répondu : retire aussi l’accès de Coach dans l’appli Whoop.",
};

export default async function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  if (await lireUtilisateur()) redirect("/");
  const { compte } = await searchParams;

  return (
    <>
      <EntetePage titre="Connexion" avecProfil={false} />
      {typeof compte === "string" && <MessageFormulaire succes={DEPART[compte]} />}
      <FormulaireConnexion />
      <Link href="/mot-de-passe-oublie" className={buttonVariants({ variant: "link" })}>
        Mot de passe oublié ?
      </Link>
      <LienPolitique />
    </>
  );
}
