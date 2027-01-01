import type { Metadata } from "next";
import { MISE_A_JOUR, TextePolitique } from "@/components/confidentialite/texte-politique";
import { EntetePage } from "@/components/entete-page";
import { lireUtilisateur } from "@/lib/session";

export const metadata: Metadata = { title: "Politique de confidentialité" };

/** Ouverte à tous : elle se lit avant de se connecter, et Whoop y renvoie */
export default async function PageConfidentialite() {
  const retour = (await lireUtilisateur()) ? { href: "/profil", nom: "Profil" } : { href: "/connexion", nom: "Connexion" };
  return (
    <>
      <EntetePage titre="Politique de confidentialité" sousTitre={`Mise à jour le ${MISE_A_JOUR}`} avecProfil={false} retour={retour} />
      <TextePolitique />
    </>
  );
}
