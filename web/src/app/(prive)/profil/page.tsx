import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { ChoixTheme } from "@/components/choix-theme";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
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
        <InviteInstallation />
      )}
      <SectionCompte email={email} />
      <ChoixTheme />
      {profil && (
        <div className="flex flex-col gap-2">
          <p className="text-base text-muted-foreground">
            Pour changer juste un détail (poids visé, activité…), utilise « Modifier mes réponses », plus haut.
          </p>
          <Link href="/profil/recommencer" className={cn(buttonVariants({ variant: "outline" }), "text-destructive")}>
            Repartir de zéro
          </Link>
        </div>
      )}
    </>
  );
}
