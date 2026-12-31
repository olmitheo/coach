import type { DemandeNotifications } from "@/lib/formes/rappels";

const MESSAGES: Record<number, string> = {
  401: "Ta session a expiré. Reconnecte-toi, puis réessaie.",
  409: "Un autre compte est connecté. Recharge la page.",
};

type Reponse = { cle?: string; abonnements?: number; recues?: number };

/** Parle à notre serveur au sujet des rappels. Un texte : le message à afficher. */
export async function demanderNotifications(compte: string, demande: DemandeNotifications): Promise<Reponse | string> {
  try {
    const reponse = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, ...demande }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!reponse.ok) return MESSAGES[reponse.status] ?? "Le serveur ne répond pas pour le moment. Réessaie plus tard.";
    return await reponse.json();
  } catch {
    return "Pas de connexion. Réessaie avec Internet.";
  }
}
