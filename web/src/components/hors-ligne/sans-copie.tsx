import { BoutonReessayer } from "@/components/bouton-reessayer";
import { EntetePage } from "@/components/entete-page";

export function SansCopie() {
  return (
    <>
      <EntetePage titre="Pas de connexion" avecProfil={false} />
      <p className="text-base text-muted-foreground">
        Coach a besoin d’Internet pour afficher cette page. Vérifie ta connexion, puis réessaie.
      </p>
      <BoutonReessayer />
    </>
  );
}
