import { demanderNotifications } from "./demander";

// L'abonnement de CE téléphone. Les réglages, eux, suivent le compte.

/** impossible : l'appli n'est pas installée, ou le téléphone est trop ancien. bloque : refusé dans les Réglages. */
export type EtatTelephone = "impossible" | "bloque" | "eteint" | "allume";

const ATTENTE_MS = 5000;
const avantDelai = <T>(promesse: Promise<T>): Promise<T> =>
  Promise.race([promesse, new Promise<never>((_, rater) => { setTimeout(() => rater(new Error("délai")), ATTENTE_MS); })]);

export const fuseauDuTelephone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
const possible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function abonnementIci(): Promise<PushSubscription | null> {
  if (!possible()) return null;
  const travailleur = await avantDelai(navigator.serviceWorker.getRegistration());
  return travailleur ? avantDelai(travailleur.pushManager.getSubscription()) : null;
}

export async function etatDuTelephone(): Promise<EtatTelephone> {
  if (!possible()) return "impossible";
  if (Notification.permission === "denied") return "bloque";
  const abonnement = await abonnementIci().catch(() => null);
  return abonnement && Notification.permission === "granted" ? "allume" : "eteint";
}

/** Range cet abonnement dans le compte, avec le fuseau actuel. Renvoie un message en cas d'échec. */
async function enregistrer(compte: string, abonnement: PushSubscription): Promise<string | null> {
  const { endpoint, keys } = abonnement.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) return "Impossible d’activer les notifications pour le moment.";
  const reponse = await demanderNotifications(compte, { action: "abonner", endpoint, p256dh: keys.p256dh, auth: keys.auth, fuseau: fuseauDuTelephone() });
  return typeof reponse === "string" ? reponse : null;
}

/** À l'ouverture : si ce téléphone est abonné, le compte connaît sa bonne adresse et son bon fuseau */
export async function rafraichirAbonnement(compte: string): Promise<void> {
  const abonnement = await abonnementIci().catch(() => null);
  if (abonnement && Notification.permission === "granted") await enregistrer(compte, abonnement);
}

function enOctets(texte: string): Uint8Array<ArrayBuffer> {
  const brut = atob(texte.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(brut, (c) => c.charCodeAt(0));
}

/** À appeler quand on touche le bouton : l'iPhone n'affiche sa question que dans ce cas. Renvoie un message en cas d'échec. */
export async function abonnerCeTelephone(compte: string): Promise<string | null> {
  try {
    if ((await Notification.requestPermission()) !== "granted") return "Autorisation refusée. Tu peux la donner plus tard dans Réglages, Notifications, Coach.";
    const reponse = await demanderNotifications(compte, { action: "cle" });
    if (typeof reponse === "string") return reponse;
    const { pushManager } = await avantDelai(navigator.serviceWorker.ready);
    const options = { userVisibleOnly: true, applicationServerKey: enOctets(reponse.cle ?? "") };
    const abonnement = await pushManager.subscribe(options).catch(async () => {
      // Un ancien abonnement, fait avec une autre clé, bloque le nouveau
      await (await pushManager.getSubscription())?.unsubscribe();
      return pushManager.subscribe(options);
    });
    return await enregistrer(compte, abonnement);
  } catch {
    return "Impossible d’activer les notifications pour le moment.";
  }
}

/**
 * Plus aucun rappel sur ce téléphone : sa ligne dans le compte, puis l'abonnement du navigateur.
 * Un seul des deux suffit pour que plus rien n'arrive. false : aucun n'a marché.
 */
export async function desabonnerCeTelephone(compte: string): Promise<boolean> {
  let abonnement: PushSubscription | null;
  try {
    abonnement = await abonnementIci();
  } catch {
    return false;
  }
  if (!abonnement) return true;
  const ligne = await demanderNotifications(compte, { action: "desabonner", endpoint: abonnement.endpoint });
  const navigateur = await avantDelai(abonnement.unsubscribe()).catch(() => false);
  return navigateur || typeof ligne !== "string";
}
