import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { MOT_SUPPRIMER } from "@/lib/compte";
import { lire } from "@/lib/formes/commun";
import { vientDeChezNous } from "@/lib/origine";
import { lireUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

const forme = z.object({
  compte: z.uuid(), confirmation: z.literal(MOT_SUPPRIMER), motDePasse: z.string().min(1).max(200), sansWhoop: z.boolean(),
});
const formeReponse = z.discriminatedUnion("resultat", [
  z.object({ resultat: z.enum(["motdepasse", "attendre", "whoop"]) }),
  z.object({ resultat: z.literal("supprime"), whoopRetire: z.boolean() }),
]);

/** Supprime le compte de la personne connectée. La fonction Supabase vérifie elle-même la session et le mot de passe. */
export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);
  const recu = lire(forme, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  const { compte, ...envoi } = recu.donnees;
  if (compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const supabase = await creerClient();
  const { data, error } = await supabase.functions.invoke("supprimer-compte", { body: envoi, timeout: 50_000 });
  const lue = error ? null : lire(formeReponse, data);
  if (!lue?.ok) {
    console.error("Suppression du compte impossible :", error?.name ?? "réponse inattendue");
    return repondre({ erreur: "service" }, 502);
  }
  if (lue.donnees.resultat === "supprime") {
    // La session n'existe plus dans Supabase : on l'oublie aussi sur cet appareil
    const boite = await cookies();
    for (const { name } of boite.getAll()) if (name.startsWith("sb-")) boite.delete(name);
  }
  return repondre(lue.donnees);
}
