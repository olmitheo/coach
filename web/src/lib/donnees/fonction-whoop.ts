import "server-only";

import { z } from "zod";
import { lire } from "@/lib/formes/commun";
import { RETOURS_WHOOP, type RetourWhoop } from "@/lib/retour-whoop";
import { creerClient } from "@/lib/supabase/server";

type Reponses = {
  connecter: { url: string };
  terminer: { resultat: RetourWhoop };
  synchroniser: { connecte: boolean; reconnecter?: boolean };
  /** retire : Whoop a confirmé que l'accès est retiré */
  deconnecter: { connecte: false; retire: boolean };
};
const FORMES: { [A in keyof Reponses]: z.ZodType<Reponses[A]> } = {
  connecter: z.object({ url: z.url({ protocol: /^https$/ }) }),
  terminer: z.object({ resultat: z.enum(RETOURS_WHOOP) }),
  synchroniser: z.object({ connecte: z.boolean(), reconnecter: z.boolean().optional() }),
  deconnecter: z.object({ connecte: z.literal(false), retire: z.boolean() }),
};

/** La première synchro remonte 6 mois : elle peut durer */
const ATTENTE_MS = 50_000;

/** Appelle la fonction Supabase « whoop » avec la session de la personne. null : pas de réponse utilisable. */
export async function appelerWhoop<A extends keyof Reponses>(action: A, extra: { etat?: string; code?: string } = {}): Promise<Reponses[A] | null> {
  const supabase = await creerClient();
  const { data, error } = await supabase.functions.invoke("whoop", { body: { action, ...extra }, timeout: ATTENTE_MS });
  const lue = error ? null : lire(FORMES[action] as z.ZodType<Reponses[A]>, data);
  if (lue?.ok) return lue.donnees;
  // Jamais le contenu : une réponse peut contenir l'adresse de connexion
  console.error(`Whoop, ${action} impossible :`, error?.name ?? "réponse inattendue");
  return null;
}
