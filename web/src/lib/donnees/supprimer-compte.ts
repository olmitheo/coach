import { MOT_SUPPRIMER } from "@/lib/compte";

type Reponse = { resultat: "motdepasse" | "attendre" | "whoop" } | { resultat: "supprime"; whoopRetire: boolean };

const MESSAGES: Record<number, string> = {
  401: "Ta session a expiré. Reconnecte-toi, puis réessaie.",
  409: "Un autre compte est connecté. Recharge la page.",
};

/** Demande la suppression à notre serveur. Un texte : le message à afficher. */
export async function demanderSuppression(compte: string, motDePasse: string, sansWhoop: boolean): Promise<Reponse | string> {
  try {
    const reponse = await fetch("/api/supprimer-compte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, confirmation: MOT_SUPPRIMER, motDePasse, sansWhoop }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!reponse.ok) return MESSAGES[reponse.status] ?? "Ton compte n’est pas supprimé. Réessaie dans un instant.";
    return await reponse.json();
  } catch {
    return "La réponse n’est pas arrivée. Vérifie ta connexion, puis rouvre l’appli pour voir si ton compte existe encore.";
  }
}
