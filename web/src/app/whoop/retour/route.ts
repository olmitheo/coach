import type { NextRequest } from "next/server";
import { appelerWhoop } from "@/lib/donnees/fonction-whoop";
import { lireAccord } from "@/lib/donnees/accord-compte";
import { lireUtilisateur } from "@/lib/session";

export const maxDuration = 60;

const aller = (adresse: string) =>
  new Response(null, { status: 303, headers: { Location: adresse, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });

/**
 * Whoop renvoie ici après « Autoriser » ou « Refuser ».
 * La fonction Supabase n'accepte le retour que si la personne connectée ici est celle qui a commencé.
 */
export async function GET(demande: NextRequest) {
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return aller("/connexion");
  if ((await lireAccord("sante")) !== "donne" || (await lireAccord("whoop")) !== "donne") return aller("/profil?whoop=refuse");
  const { searchParams } = demande.nextUrl;
  const reponse = await appelerWhoop("terminer", {
    etat: (searchParams.get("state") ?? "").slice(0, 200),
    code: (searchParams.get("code") ?? "").slice(0, 2000),
  });
  return aller(`/profil?whoop=${reponse?.resultat ?? "erreur"}`);
}
