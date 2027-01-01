const MESSAGES: Record<number, string> = {
  403: "Il manque ton accord pour lire Whoop. Déconnecte ton Whoop, puis relie-le.",
  401: "Ta session a expiré. Reconnecte-toi, puis réessaie.",
  409: "Un autre compte est connecté. Recharge la page.",
  502: "Whoop ne répond pas pour le moment. Réessaie plus tard.",
};

type Reponse = { url?: string; connecte?: boolean; reconnecter?: boolean; retire?: boolean };

/** Demande quelque chose à Whoop, par notre serveur. Un texte : le message à afficher. */
export async function demanderWhoop(compte: string, action: "connecter" | "synchroniser" | "deconnecter", accord?: true): Promise<Reponse | string> {
  try {
    const reponse = await fetch("/api/whoop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, action, accord }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!reponse.ok) return MESSAGES[reponse.status] ?? "Ça n’a pas marché. Réessaie dans un instant.";
    return await reponse.json();
  } catch {
    return "Pas de connexion. Réessaie avec Internet.";
  }
}
