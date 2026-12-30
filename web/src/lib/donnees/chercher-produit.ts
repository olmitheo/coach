import type { Produit } from "@/lib/aliments/produit";
import { formeReponseProduit } from "@/lib/formes/produit";

/** Demande un produit à notre serveur. null : inconnu d'Open Food Facts. */
export async function chercherProduit(code: string): Promise<{ produit: Produit | null } | { erreur: string }> {
  try {
    const reponse = await fetch("/api/produit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(12_000),
    });
    if (reponse.status === 401) return { erreur: "Ta session a expiré. Reconnecte-toi pour chercher un produit." };
    if (reponse.ok) {
      const lue = formeReponseProduit.safeParse(await reponse.json());
      if (lue.success) return lue.data;
    } else if (reponse.status === 503) return { erreur: "Open Food Facts ne répond pas. Réessaie dans un instant." };
  } catch {
    // Pas de réseau : même message
  }
  return { erreur: "Il faut Internet pour chercher un nouveau produit." };
}
