import { EntetePage } from "@/components/entete-page";

export function EcranAVenir({ titre, rechargement }: { titre: string; rechargement?: boolean }) {
  return (
    <>
      <EntetePage titre={titre} rechargement={rechargement} />
      <p className="rounded-lg bg-card p-4 text-base text-muted-foreground">
        Bientôt ici.
      </p>
    </>
  );
}
