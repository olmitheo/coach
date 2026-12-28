import type { NextRequest } from "next/server";
import { formeEnvoi, formeReponse, OCTETS_MAX } from "@/lib/formes/modifications";
import { lire } from "@/lib/formes/commun";
import type { Json } from "@/lib/database.types";
import { lireUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

// La seule adresse où le téléphone envoie ses modifications.
// Pas une action serveur : leur identifiant change entre deux versions, un envoi en attente se perdrait.

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

/** Seules nos propres pages peuvent envoyer : les autres sites sont refusés */
function vientDeChezNous(demande: NextRequest) {
  const origine = demande.headers.get("origin");
  const hote = demande.headers.get("x-forwarded-host") ?? demande.headers.get("host");
  return !!origine && URL.canParse(origine) && new URL(origine).host === hote;
}

export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  if (!demande.headers.get("content-type")?.startsWith("application/json")) return repondre({ erreur: "format" }, 415);

  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);

  if (Number(demande.headers.get("content-length") ?? 0) > OCTETS_MAX) return repondre({ erreur: "taille" }, 413);
  const corps = await demande.text();
  if (Buffer.byteLength(corps) > OCTETS_MAX) return repondre({ erreur: "taille" }, 413);

  let recu: unknown;
  try {
    recu = JSON.parse(corps);
  } catch {
    return repondre({ erreur: "format" }, 400);
  }
  const envoi = lire(formeEnvoi, recu);
  if (!envoi.ok) {
    // Des noms de champs seulement, jamais une valeur : ce sont des données de santé
    console.error("Envoi mal formé :", envoi.erreurs.slice(0, 10).join(", "));
    return repondre({ erreur: "forme" }, 400);
  }
  if (envoi.donnees.compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const supabase = await creerClient();
  const { data, error } = await supabase.rpc("enregistrer_modifications", { p_modifs: envoi.donnees.modifications as Json });
  const reponse = error ? null : lire(formeReponse, { resultats: data, le: new Date().toISOString() });
  if (!reponse?.ok) {
    console.error("Enregistrement impossible :", error?.code ?? "réponse inattendue");
    return error?.code === "54000" ? repondre({ erreur: "taille" }, 413) : repondre({ erreur: "service" }, 503);
  }
  return repondre(reponse.donnees);
}
