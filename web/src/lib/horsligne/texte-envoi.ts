import type { Attente } from "./magasin";

export const texteEnvoi = (nombre: number) => `${nombre} modification${nombre > 1 ? "s" : ""} à envoyer.`;

export const SUITE_ENVOI: Record<NonNullable<Attente>, string> = {
  reseau: "L’envoi se fera tout seul avec Internet, quand l’appli est ouverte.",
  session: "Ta session a expiré : reconnecte-toi pour l’envoyer.",
  compte: "Un autre compte est connecté : recharge la page.",
};
