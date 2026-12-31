import { z } from "zod";
import { instant, liste } from "./commun";

/** Un rappel à envoyer. La base refait les mêmes contrôles (programmer_rappels). */
export const formeRappel = z.strictObject({
  cle: z.string().min(1).max(80),
  type: z.enum(["dejeuner", "diner", "seance", "pesee", "bilan", "felicitation"]),
  quand: instant,
  expire: instant,
  fuseau: z.string().min(1).max(60),
  titre: z.string().min(1).max(80),
  texte: z.string().min(1).max(300),
  lien: z.string().regex(/^\/[a-z-]*$/),
});
export type Rappel = z.infer<typeof formeRappel>;
export const RAPPELS_MAX = 60;

/** Où écrire à ce téléphone : seulement chez Apple, Google ou Mozilla, comme la fonction d'envoi */
const adresse = z.url({ protocol: /^https$/, hostname: /^(fcm\.googleapis\.com|.+\.push\.apple\.com|.+\.push\.services\.mozilla\.com)$/ }).max(1000);
const cle64 = (max: number) => z.string().min(10).max(max).regex(/^[A-Za-z0-9_-]+=*$/);

const compte = z.uuid();
export const formeDemandeNotifications = z.discriminatedUnion("action", [
  z.strictObject({ compte, action: z.literal("cle") }),
  z.strictObject({ compte, action: z.literal("test") }),
  z.strictObject({ compte, action: z.literal("abonner"), endpoint: adresse, p256dh: cle64(200), auth: cle64(100), fuseau: z.string().min(1).max(60) }),
  z.strictObject({ compte, action: z.literal("desabonner"), endpoint: adresse }),
  z.strictObject({ compte, action: z.literal("programmer"), rappels: liste(formeRappel, RAPPELS_MAX) }),
]);
type SansCompte<T> = T extends unknown ? Omit<T, "compte"> : never;
export type DemandeNotifications = SansCompte<z.infer<typeof formeDemandeNotifications>>;
