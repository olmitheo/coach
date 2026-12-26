import Link from "next/link";
import { EntetePage } from "@/components/entete-page";
import { buttonVariants } from "@/components/ui/button";

export default function PageIntrouvable() {
  return (
    <>
      <EntetePage titre="Page introuvable" avecProfil={false} />
      <p className="text-[15px] text-muted-foreground">
        Cette page n’existe pas.
      </p>
      <Link href="/" className={buttonVariants()}>
        Retour à Aujourd’hui
      </Link>
    </>
  );
}
