import type { EtatFormulaire } from "@/lib/compte";

export function MessageFormulaire({ erreur, succes }: EtatFormulaire) {
  if (erreur)
    return (
      <p role="alert" className="text-[15px] font-medium text-destructive">
        {erreur}
      </p>
    );
  if (succes)
    return (
      <p role="status" className="rounded-lg bg-card p-4 text-[15px]">
        {succes}
      </p>
    );
  return null;
}
