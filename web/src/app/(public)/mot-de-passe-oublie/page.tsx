import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { EntetePage } from "@/components/entete-page";
import { FormulaireDemandeCode } from "@/components/formulaire-demande-code";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default async function PageMotDePasseOublie() {
  await connection(); // page calculée à chaque visite, pour le nonce de la CSP

  return (
    <>
      <EntetePage titre="Mot de passe oublié" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Écris ton adresse. Tu recevras un code à taper ici.
      </p>
      <FormulaireDemandeCode />
      <div className="flex flex-col">
        <Link href="/mot-de-passe-oublie/code" className={buttonVariants({ variant: "link" })}>
          J’ai déjà un code
        </Link>
        <Link href="/connexion" className={buttonVariants({ variant: "link" })}>
          Retour à la connexion
        </Link>
      </div>
    </>
  );
}
