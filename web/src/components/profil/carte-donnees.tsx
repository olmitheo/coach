import { cn } from "cn";
import Link from "next/link";
import { Carte } from "@/components/carte";
import { LienPolitique } from "@/components/confidentialite/lien-politique";
import { BoutonExport } from "@/components/profil/bouton-export";
import { buttonVariants } from "@/components/ui/button";

/** Tes droits : récupérer, comprendre, retirer, effacer */
export function CarteDonnees({ compte }: { compte: string }) {
  return (
    <Carte titre="Tes données">
      <p className="text-base text-muted-foreground">Un fichier avec tout ce que contient ton compte, à garder où tu veux.</p>
      <BoutonExport compte={compte} />
      <Link href="/accord" className={cn(buttonVariants({ variant: "outline" }))}>
        Voir ou retirer mon accord
      </Link>
      <LienPolitique />
      <Link href="/profil/supprimer" className={cn(buttonVariants({ variant: "ghost" }), "text-destructive")}>
        Supprimer mon compte
      </Link>
    </Carte>
  );
}
