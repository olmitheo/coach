import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { EntetePage } from "@/components/entete-page";
import { FormulaireRecommencer } from "@/components/profil/formulaire-recommencer";
import { buttonVariants } from "@/components/ui/button";
import { exigerUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Repartir de zéro" };

const EFFACE = [
  "Ton profil, ton objectif, tes paliers et tes phases",
  "Tes repas, tes pesées et tes jours de créatine",
  "Tes séances, tes semaines de sport et tes records",
  "Tes menus et ta liste de courses",
  "Ta flamme",
];
const GARDE = [
  "Ton compte et ta conversation avec le coach",
  "Ta connexion et ton historique Whoop",
  "Tes aliments perso, tes compléments et tes favoris",
  "Tes plats enregistrés",
  "Tes réglages de notifications, des messages du coach et ton thème",
  "Tes allergies et tes aliments refusés",
  "Tes tournois à venir",
];

export default async function PageRecommencer() {
  const { id } = await exigerUtilisateur();
  return (
    <>
      <EntetePage titre="Repartir de zéro" sousTitre="Efface ton programme et ton suivi" avecProfil={false} />
      <section className="flex flex-col gap-bloc rounded-carte bg-card p-carte">
        <p className="text-base">
          Pour changer juste un détail (poids visé, activité…), utilise « Modifier mes réponses ». Rien n’est effacé.
        </p>
        <Link href="/installation" replace className={buttonVariants({ variant: "outline" })}>
          Modifier mes réponses
        </Link>
      </section>
      {[["Ce qui sera effacé", EFFACE] as const, ["Ce qui est gardé", GARDE] as const].map(([titre, lignes]) => (
        <section key={titre} className="flex flex-col gap-2 rounded-lg bg-card p-4">
          <h2 className="text-[15px] font-semibold">{titre}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
            {lignes.map((ligne) => <li key={ligne}>{ligne}</li>)}
          </ul>
        </section>
      ))}
      <p className="text-[15px]">
        L’effacement vaut pour ton compte et tous tes appareils. On ne peut pas revenir en arrière.
      </p>
      <FormulaireRecommencer compte={id} />
      <Link href="/profil" replace className={cn(buttonVariants({ variant: "ghost" }))}>
        Annuler
      </Link>
    </>
  );
}
