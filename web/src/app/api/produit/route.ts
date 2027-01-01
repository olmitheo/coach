import type { NextRequest } from "next/server";
import { CHAMPS_OFF, produitDepuisOff } from "@/lib/aliments/open-food-facts";
import { lire } from "@/lib/formes/commun";
import { formeDemandeProduit } from "@/lib/formes/produit";
import { vientDeChezNous } from "@/lib/origine";
import { lireAccord } from "@/lib/donnees/accord-compte";
import { lireUtilisateur } from "@/lib/session";

// Cherche un code-barres sur Open Food Facts. C'est notre serveur qui demande : Open Food Facts ne reçoit
// que le code, ni l'adresse du téléphone, ni le compte.

const OFF = "https://world.openfoodfacts.org";
const OCTETS_MAX = 500_000;

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);
  if ((await lireAccord("sante")) !== "donne") return repondre({ erreur: "accord" }, 403);
  if (Number(demande.headers.get("content-length") ?? 0) > 200) return repondre({ erreur: "taille" }, 413);

  const recu = lire(formeDemandeProduit, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  const { code } = recu.donnees; // seulement des chiffres : rien d'autre ne peut entrer dans l'adresse

  try {
    const reponse = await fetch(`${OFF}/api/v2/product/${code}.json?fields=${CHAMPS_OFF}`, {
      headers: { "User-Agent": "journal-alimentaire/1.0", Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (reponse.status === 404) return repondre({ produit: null });
    if (!reponse.ok) throw new Error(`réponse ${reponse.status}`);
    const corps = await reponse.text();
    if (corps.length > OCTETS_MAX) throw new Error("réponse trop grosse");
    return repondre({ produit: produitDepuisOff(code, JSON.parse(corps)) });
  } catch (e) {
    console.error("Open Food Facts :", e instanceof Error ? e.name : "erreur"); // jamais le code : il dit ce que tu manges
    return repondre({ erreur: "service" }, 503);
  }
}
