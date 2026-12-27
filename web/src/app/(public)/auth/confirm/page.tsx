import type { Metadata } from "next";
import Link from "next/link";
import { EntetePage } from "@/components/entete-page";
import { FormulaireLien } from "@/components/formulaire-lien";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  referrer: "no-referrer", // l'adresse contient un code à usage unique
};

// Le lien n'est utilisé qu'après un appui : certaines messageries ouvrent
// les liens toutes seules, ce qui l'userait avant la personne.
export default async function PageConfirmer({
  searchParams,
}: PageProps<"/auth/confirm">) {
  const { token_hash: tokenHash, type } = await searchParams;
  const valide = typeof tokenHash === "string" && tokenHash && type === "recovery";

  return (
    <>
      <EntetePage titre="Nouveau mot de passe" avecProfil={false} />
      {valide ? (
        <>
          <p className="text-[15px] text-muted-foreground">
            Appuie sur Continuer pour choisir un nouveau mot de passe.
          </p>
          <FormulaireLien tokenHash={tokenHash} />
        </>
      ) : (
        <p role="alert" className="text-[15px]">
          Ce lien n’est pas valide.
        </p>
      )}
      <Link href="/mot-de-passe-oublie" className={buttonVariants({ variant: "link" })}>
        Demander un nouveau code
      </Link>
    </>
  );
}
