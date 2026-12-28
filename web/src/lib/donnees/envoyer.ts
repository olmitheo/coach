import { formeReponse, type Modification } from "@/lib/formes/modifications";

type SansEntete<T> = T extends unknown ? Omit<T, "id" | "quand"> : never;
/** Une modification telle qu'un écran la demande : son numéro et son heure sont ajoutés ici */
export type Demande = SansEntete<Modification>;

const MESSAGES: Record<number, string> = {
  401: "Ta session a expiré. Reconnecte-toi, puis réessaie.",
  409: "Un autre compte est connecté. Recharge la page.",
  413: "C’est trop gros pour être enregistré.",
};

/** Enregistre tout de suite dans le compte. Renvoie un message en cas d'échec, sinon null. */
export async function envoyer(compte: string, demandes: Demande[]): Promise<string | null> {
  const quand = new Date().toISOString();
  const modifications = demandes.map((d) => ({ ...d, id: crypto.randomUUID(), quand }));
  let reponse: Response;
  try {
    reponse = await fetch("/api/enregistrer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, modifications }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return "Pas de connexion : rien n’est enregistré. Réessaie dans un instant.";
  }
  if (!reponse.ok) return MESSAGES[reponse.status] ?? "L’enregistrement n’a pas marché. Réessaie dans un instant.";
  const lue = formeReponse.safeParse(await reponse.json().catch(() => null));
  if (!lue.success || lue.data.resultats.some((r) => r.etat === "refusee"))
    return "Une valeur n’a pas pu être enregistrée. Vérifie tes réponses.";
  // Une modification plus récente est déjà dans le compte : le dire, sinon ce changement serait perdu en silence
  if (lue.data.resultats.some((r) => r.etat === "ignoree"))
    return "Pas enregistré : un changement plus récent existe déjà. Recharge la page. Si ça continue, vérifie l’heure de ton téléphone.";
  return null;
}
