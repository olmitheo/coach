import type { NextRequest } from "next/server";
import { z } from "zod";
import { lire } from "@/lib/formes/commun";
import { formeDemandeNotifications } from "@/lib/formes/rappels";
import { vientDeChezNous } from "@/lib/origine";
import { lireAccord } from "@/lib/donnees/accord-compte";
import { lireUtilisateur } from "@/lib/session";
import { creerClient } from "@/lib/supabase/server";

const repondre = (corps: object, status = 200) =>
  Response.json(corps, { status, headers: { "Cache-Control": "private, no-store" } });

const formeCle = z.object({ cle: z.string().min(80).max(100) });
const formeTest = z.object({ abonnements: z.number(), recues: z.number() });

/** Les rappels de la personne connectée : abonner ce téléphone, l'oublier, essayer, et prévoir les prochains jours */
export async function POST(demande: NextRequest) {
  if (!vientDeChezNous(demande)) return repondre({ erreur: "origine" }, 403);
  const utilisateur = await lireUtilisateur();
  if (!utilisateur) return repondre({ erreur: "connexion" }, 401);
  if ((await lireAccord("sante")) !== "donne") return repondre({ erreur: "accord" }, 403);

  const recu = lire(formeDemandeNotifications, await demande.json().catch(() => null));
  if (!recu.ok) return repondre({ erreur: "forme" }, 400);
  const d = recu.donnees;
  if (d.compte !== utilisateur.id) return repondre({ erreur: "compte" }, 409);

  const supabase = await creerClient();
  const panne = (code: string | undefined) => {
    console.error(`Notifications, ${d.action} impossible :`, code ?? "réponse inattendue");
    return repondre({ erreur: "service" }, 502);
  };
  switch (d.action) {
    case "cle":
    case "test": {
      const { data, error } = await supabase.functions.invoke("notifications", { body: { action: d.action }, timeout: 20_000 });
      const lue = lire<object>(d.action === "cle" ? formeCle : formeTest, data);
      return error || !lue.ok ? panne(error?.name) : repondre(lue.donnees);
    }
    case "abonner": {
      const { endpoint, p256dh, auth, fuseau } = d;
      const { error } = await supabase.from("notif_abonnements")
        .upsert({ endpoint, p256dh, auth, fuseau, modifie_le: new Date().toISOString() }, { onConflict: "user_id,endpoint" });
      return error ? panne(error.code) : repondre({});
    }
    case "desabonner": {
      const { error } = await supabase.from("notif_abonnements").delete().eq("endpoint", d.endpoint);
      return error ? panne(error.code) : repondre({});
    }
    case "programmer": {
      const { error } = await supabase.rpc("programmer_rappels", { p_rappels: d.rappels });
      return error ? panne(error.code) : repondre({});
    }
  }
}
