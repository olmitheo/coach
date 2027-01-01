import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { ChoixTheme } from "@/components/choix-theme";
import { EntetePage } from "@/components/entete-page";
import { InviteInstallation } from "@/components/invite-installation";
import { PlanEtReponses } from "@/components/profil/plan-et-reponses";
import { CarteDonnees } from "@/components/profil/carte-donnees";
import { CarteNotifications } from "@/components/profil/carte-notifications";
import { CarteWhoop } from "@/components/profil/carte-whoop";
import { ReglagesProgramme } from "@/components/profil/reglages-programme";
import { ResumeSport } from "@/components/profil/resume-sport";
import { SectionCompte } from "@/components/section-compte";
import { buttonVariants } from "@/components/ui/button";
import { lireProfil } from "@/lib/donnees/lire-profil";
import { nomsIngredients } from "@/lib/donnees/noms-ingredients";
import { retourWhoop } from "@/lib/retour-whoop";
import { exigerAccord } from "@/lib/donnees/accord-compte";

export const metadata: Metadata = { title: "Profil" };

export default async function PageProfil({ searchParams }: PageProps<"/profil">) {
  const { email } = await exigerAccord();
  const [donnees, { whoop }] = await Promise.all([lireProfil(), searchParams]);
  const { compte, profil, pesees, perso } = donnees;

  return (
    <>
      <EntetePage titre="Profil" avecProfil={false} />
      {profil ? (
        <>
          <PlanEtReponses donnees={donnees} />
          <ResumeSport serveur={donnees} />
          <CarteWhoop serveur={donnees} retour={retourWhoop(whoop)} />
          <CarteNotifications serveur={donnees} />
          <ReglagesProgramme compte={compte} profil={profil} pesees={pesees} perso={perso} noms={nomsIngredients()} />
        </>
      ) : (
        <InviteInstallation />
      )}
      <SectionCompte compte={compte} email={email} />
      <CarteDonnees compte={compte} />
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
