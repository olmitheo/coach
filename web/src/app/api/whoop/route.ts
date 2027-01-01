import type { NextRequest } from "next/server";
import { z } from "zod";
import { appelerWhoop } from "@/lib/donnees/fonction-whoop";
import { lire } from "@/lib/formes/commun";
import { vientDeChezNous } from "@/lib/origine";
import { lireAccord, noterAccord } from "@/lib/donnees/accord-compte";
import { lireUtilisateur } from "@/lib/session";

export const maxDuration = 60;

const forme = z.object({ compte: z.uuid(), action: z.enum(["connecter", "synchroniser", "deconnecter"]), accord: z.literal(true).optional() });

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

/** Relier, mettre à jour ou déconnecter le Whoop de la personne connectée */
export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);
  if ((await lireAccord("sante")) !== "donne") return repondre({ erreur: "accord" }, 403);

  const recu = lire(forme, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  if (recu.donnees.compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const { action, accord } = recu.donnees;
  // Whoop a son propre accord : la case cochée est notée avant d'ouvrir la page de Whoop
  if (action === "connecter") {
    if (accord && !(await noterAccord("whoop", true))) return repondre({ erreur: "service" }, 502);
    if (!accord && (await lireAccord("whoop")) !== "donne") return repondre({ erreur: "accord" }, 403);
  }
  const reponse = await appelerWhoop(action);
  if (action === "deconnecter" && reponse) await noterAccord("whoop", false);
  return reponse ? repondre(reponse) : repondre({ erreur: "service" }, 502);
}
