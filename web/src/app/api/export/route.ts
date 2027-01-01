import type { NextRequest } from "next/server";
import { z } from "zod";
import { LIGNES_PAR_PAGE, NOMS_EXPORT, TABLES_EXPORT } from "@/lib/export-tables";
import { lire } from "@/lib/formes/commun";
import { vientDeChezNous } from "@/lib/origine";
import { lireUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

// « Exporter mes données », une page d'une table à la fois : la réponse reste petite, même après des années.
// Pas d'accord demandé : récupérer ses données est un droit, même après l'avoir retiré.

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

const forme = z.object({ compte: z.uuid(), table: z.enum(["compte", ...NOMS_EXPORT]), debut: z.int().min(0).max(1_000_000) });

export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);
  const recu = lire(forme, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  const { compte, table, debut } = recu.donnees;
  if (compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const supabase = await creerClient();
  if (table === "compte") {
    const { data, error } = await supabase.auth.getUser();
    if (error) return repondre({ erreur: "service" }, 503);
    return repondre({ lignes: [{ id: data.user.id, email: data.user.email, cree_le: data.user.created_at }] });
  }

  const { ordre, colonnes }: { ordre: string[]; colonnes?: string[] } = TABLES_EXPORT[table];
  // La base ne donne que les lignes de cette personne (RLS), et on le redemande ici.
  // Les noms viennent de notre liste, jamais de la demande ; TypeScript ne sait pas suivre 22 tables à la fois.
  let lecture = supabase.from(table as "pesees").select(colonnes?.join(", ") ?? "*").eq("user_id", utilisateur.id);
  for (const colonne of ordre) lecture = lecture.order(colonne);
  const { data, error } = await lecture.range(debut, debut + LIGNES_PAR_PAGE - 1);
  if (error) {
    console.error(`Export, ${table} illisible :`, error.code);
    return repondre({ erreur: "service" }, 503);
  }
  const lignes = (data as unknown as Record<string, unknown>[]).map((ligne) => {
    const reste = { ...ligne };
    delete reste.user_id; // donné une seule fois, en haut du fichier
    return reste;
  });
  return repondre({ lignes });
}
