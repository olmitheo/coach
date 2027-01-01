import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { FormulaireAccord } from "@/components/accord/formulaire-accord";
import { RetirerAccord } from "@/components/accord/retirer-accord";
import { TexteAccord } from "@/components/accord/texte-accord";
import { BoutonDeconnexion } from "@/components/bouton-deconnexion";
import { Carte } from "@/components/carte";
import { LienPolitique } from "@/components/confidentialite/lien-politique";
import { EntetePage } from "@/components/entete-page";
import { BoutonExport } from "@/components/profil/bouton-export";
import { buttonVariants } from "@/components/ui/button";
import { lireAccord } from "@/lib/donnees/accord-compte";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Tes données de santé" };

export default async function PageAccord() {
  const { id } = await exigerUtilisateur();
  const etat = await lireAccord("sante");
  const donne = etat === "donne";

  return (
    <>
      <EntetePage
        titre="Tes données de santé"
        sousTitre={donne ? "Tu as donné ton accord" : etat === "retire" ? "Tu as retiré ton accord" : "Coach a besoin de ton accord"}
        avecProfil={false}
        retour={donne ? { href: "/profil", nom: "Profil" } : undefined}
      />
      <TexteAccord />
      <LienPolitique />
      {donne ? <RetirerAccord compte={id} /> : <FormulaireAccord />}
      {!donne && (
        <Carte titre="Tu ne veux pas ?">
          <p className="text-base text-muted-foreground">
            {etat === "retire"
              ? "Coach ne lit plus tes données, mais elles sont encore dans ton compte. Pour les effacer, supprime ton compte."
              : "Coach ne peut pas marcher sans ces données. Tu peux partir sans rien donner."}
          </p>
          <BoutonExport compte={id} />
          <BoutonDeconnexion compte={id} />
          <Link href="/profil/supprimer" className={cn(buttonVariants({ variant: "ghost" }), "text-destructive")}>
            Supprimer mon compte
          </Link>
        </Carte>
      )}
    </>
  );
}
