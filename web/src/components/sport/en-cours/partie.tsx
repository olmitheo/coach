import { useEffect } from "react";

/** La séance a été finie ou abandonnée ailleurs : le panneau n'a plus rien à montrer, il se ferme */
export function SeancePartie({ fermer }: { fermer: () => void }) {
  useEffect(fermer, []); // eslint-disable-line react-hooks/exhaustive-deps -- une seule fois
  return null;
}
