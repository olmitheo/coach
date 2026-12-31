import { MODIFICATIONS_MAX, formeReponse, type Modification, type Resultat } from "@/lib/formes/modifications";

type SansEntete<T> = T extends unknown ? Omit<T, "id" | "quand"> & { quand?: string } : never;
/** Une modification telle qu'un écran la demande : son numéro et son heure sont ajoutés ici, sauf si elle a déjà une heure */
export type Demande = SansEntete<Modification>;

export function preparer(demandes: Demande[], quand: Date): Modification[] {
  return demandes.map((d) => ({ ...d, id: crypto.randomUUID(), quand: d.quand ?? quand.toISOString() }));
}

/** reseau : à retenter plus tard. session : se reconnecter. compte : un autre compte est connecté. forme : jamais acceptée telle quelle. */
export type Raison = "reseau" | "session" | "compte" | "forme";
const RAISONS: Record<number, Raison> = { 400: "forme", 401: "session", 409: "compte", 413: "forme" };

/** Envoie des modifications. « le » : l'heure du serveur, après l'enregistrement. */
export async function envoyerLot(compte: string, modifications: Modification[]): Promise<{ raison: Raison } | { resultats: Resultat[]; le: string }> {
  try {
    const reponse = await fetch("/api/enregistrer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, modifications }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!reponse.ok) return { raison: RAISONS[reponse.status] ?? "reseau" };
    const lue = formeReponse.safeParse(await reponse.json());
    return lue.success ? lue.data : { raison: "reseau" };
  } catch {
    return { raison: "reseau" };
  }
}

/** Ce que l'appli prépare toute seule, sans la file : perdu, ce sera refait à la prochaine lecture du compte. true : tout est parti. */
export async function envoyerPlusieurs(compte: string, demandes: Demande[]): Promise<boolean> {
  const modifications = preparer(demandes, new Date());
  for (let i = 0; i < modifications.length; i += MODIFICATIONS_MAX)
    if ("raison" in (await envoyerLot(compte, modifications.slice(i, i + MODIFICATIONS_MAX)))) return false;
  return true;
}

const MESSAGES: Record<Raison, string> = {
  reseau: "Pas de connexion : rien n’est enregistré. Réessaie dans un instant.",
  session: "Ta session a expiré. Reconnecte-toi, puis réessaie.",
  compte: "Un autre compte est connecté. Recharge la page.",
  forme: "Une valeur n’a pas pu être enregistrée. Vérifie tes réponses.",
};

/** Enregistre tout de suite dans le compte, sans passer par la file. Renvoie un message en cas d'échec, sinon null. */
export async function envoyer(compte: string, demandes: Demande[]): Promise<string | null> {
  const issue = await envoyerLot(compte, preparer(demandes, new Date()));
  if ("raison" in issue) return MESSAGES[issue.raison];
  if (issue.resultats.some((r) => r.etat === "refusee")) return MESSAGES.forme;
  // Une modification plus récente est déjà dans le compte : le dire, sinon ce changement serait perdu en silence
  if (issue.resultats.some((r) => r.etat === "ignoree"))
    return "Pas enregistré : un changement plus récent existe déjà. Recharge la page. Si ça continue, vérifie l’heure de ton téléphone.";
  return null;
}
