// Réglages identiques dans Supabase (Authentication › Sign In / Providers › Email)
export const LONGUEUR_CODE = 8;
export const MOT_DE_PASSE_MIN = 10;
// Au-delà de 72 octets, Supabase refuse le mot de passe
export const MOT_DE_PASSE_MAX = 72;

/** À taper pour supprimer son compte. Le même mot dans la fonction Supabase. */
export const MOT_SUPPRIMER = "SUPPRIMER";

/** Ce qu'une action répond à son formulaire */
export type EtatFormulaire = {
  erreur?: string;
  succes?: string;
  email?: string;
};
