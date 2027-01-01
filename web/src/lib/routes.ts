// Toute page absente de cette liste demande d'être connecté
const PUBLIQUES = [
  "/connexion",
  "/mot-de-passe-oublie",
  "/mot-de-passe-oublie/code",
  "/auth/confirm",
  "/confidentialite",
];

export function estPublique(chemin: string) {
  return PUBLIQUES.includes(chemin);
}
