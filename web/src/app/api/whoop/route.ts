import type { NextRequest } from "next/server";
import { z } from "zod";
import { appelerWhoop } from "@/lib/donnees/fonction-whoop";
import { lire } from "@/lib/formes/commun";
import { vientDeChezNous } from "@/lib/origine";
import { lireUtilisateur } from "@/lib/session";

export const maxDuration = 60;

const forme = z.object({ compte: z.uuid(), action: z.enum(["connecter", "synchroniser", "deconnecter"]) });

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

/** Relier, mettre à jour ou déconnecter le Whoop de la personne connectée */
export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);

  const recu = lire(forme, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  if (recu.donnees.compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const reponse = await appelerWhoop(recu.donnees.action);
  return reponse ? repondre(reponse) : repondre({ erreur: "service" }, 502);
}
