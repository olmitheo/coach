import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { EntetePage } from "@/components/entete-page";
import { FormulaireCode } from "@/components/formulaire-code";
import { buttonVariants } from "@/components/ui/button";
import { COOKIE_REPRISE } from "@/lib/reprise";

export const metadata: Metadata = { title: "Code reçu par e-mail" };

export default async function PageCode() {
  const email = (await cookies()).get(COOKIE_REPRISE)?.value ?? "";

  return (
    <>
      <EntetePage titre="Code reçu par e-mail" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Si un compte existe avec cette adresse, un code vient d’être envoyé.
        Regarde aussi dans les indésirables.
      </p>
      <FormulaireCode email={email} />
      <Link href="/mot-de-passe-oublie" className={buttonVariants({ variant: "link" })}>
        Demander un nouveau code
      </Link>
    </>
  );
}
