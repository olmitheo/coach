import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { Carte } from "@/components/carte";
import { EntetePage } from "@/components/entete-page";
import { BoutonExport } from "@/components/profil/bouton-export";
import { FormulaireSupprimer } from "@/components/profil/formulaire-supprimer";
import { buttonVariants } from "@/components/ui/button";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Supprimer mon compte" };

export default async function PageSupprimer() {
  const { id, email } = await exigerUtilisateur();
  return (
    <>
      <EntetePage titre="Supprimer mon compte" sousTitre="C’est définitif, on ne peut pas revenir en arrière" avecProfil={false} />
      <Carte titre="Avant de partir">
        <p className="text-base">Tu peux garder une copie de tout ce que contient ton compte.</p>
        <BoutonExport compte={id} />
      </Carte>
      <Carte titre="Ce qui sera effacé">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-base">
          <li>Ton compte et toutes tes données en ligne, tout de suite</li>
          <li>L’accès de Coach à ton Whoop, et les données copiées</li>
          <li>La copie gardée sur ce téléphone</li>
        </ul>
        <p className="text-base text-muted-foreground">
          Déconnecte-toi d’abord sur tes autres appareils : leur copie ne s’efface pas d’ici.
        </p>
      </Carte>
      <FormulaireSupprimer compte={id} email={email} />
      <Link href="/profil" replace className={cn(buttonVariants({ variant: "ghost" }))}>
        Annuler
      </Link>
    </>
  );
}
