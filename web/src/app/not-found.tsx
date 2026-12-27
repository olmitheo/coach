import Link from "next/link";
import { connection } from "next/server";
import { Cadre } from "@/components/cadre";
import { EntetePage } from "@/components/entete-page";
import { buttonVariants } from "@/components/ui/button";

export default async function PageIntrouvable() {
  await connection(); // page calculée à chaque visite, pour le nonce de la CSP

  return (
    <Cadre>
      <EntetePage titre="Page introuvable" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Cette page n’existe pas.
      </p>
      <Link href="/" className={buttonVariants()}>
        Retour à Aujourd’hui
      </Link>
    </Cadre>
  );
}
