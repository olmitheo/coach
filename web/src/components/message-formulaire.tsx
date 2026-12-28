import type { EtatFormulaire } from "@/lib/compte";

export function MessageFormulaire({ erreur, succes }: EtatFormulaire) {
  if (erreur)
    return (
      <p role="alert" className="text-base font-medium text-destructive">
        {erreur}
      </p>
    );
  if (succes)
    return (
      <p role="status" className="text-base font-medium">
        {succes}
      </p>
    );
  return null;
}
