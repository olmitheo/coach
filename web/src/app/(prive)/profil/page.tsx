import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { ChoixTheme } from "@/components/choix-theme";
import { EntetePage } from "@/components/entete-page";
import { MesReponses } from "@/components/mes-reponses";
import { MonPlan } from "@/components/mon-plan";
import { ReglagesProgramme } from "@/components/profil/reglages-programme";
import { SectionCompte } from "@/components/section-compte";
import { buttonVariants } from "@/components/ui/button";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { nomsIngredients } from "@/lib/donnees/noms-ingredients";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Profil" };

export default async function PageProfil() {
  const { email } = await exigerUtilisateur();
  const { compte, profil, pesees, perso } = await lireProfil();

  return (
    <>
      <EntetePage titre="Profil" avecProfil={false} />
      {profil ? (
        <>
          <MonPlan profil={profil} pesees={pesees} />
          <MesReponses profil={profil} />
          <ReglagesProgramme compte={compte} profil={profil} pesees={pesees} perso={perso} noms={nomsIngredients()} />
        </>
      ) : (
        <section className="flex flex-col gap-3 rounded-lg bg-card p-4">
          <p className="text-[15px]">Réponds à quelques questions pour calculer ton plan.</p>
          <Link href="/installation" className={buttonVariants()}>
            Commencer l’installation
          </Link>
        </section>
      )}
      <SectionCompte email={email} />
      <ChoixTheme />
      {profil && (
        <Link href="/profil/recommencer" className={cn(buttonVariants({ variant: "outline" }), "text-destructive")}>
          Recommencer l’installation
        </Link>
      )}
    </>
  );
}
