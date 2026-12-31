/** Ce que la page de retour de Whoop peut dire au Profil (/profil?whoop=…) */
export const RETOURS_WHOOP = ["connecte", "annule", "expire", "refuse", "erreur"] as const;
export type RetourWhoop = (typeof RETOURS_WHOOP)[number];

/** Vient de l'adresse de la page : tout ce qui n'est pas dans la liste est ignoré */
export const retourWhoop = (texte: unknown): RetourWhoop | undefined => RETOURS_WHOOP.find((r) => r === texte);
