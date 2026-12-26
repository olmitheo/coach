import { EntetePage } from "@/components/entete-page";

export function EcranAVenir({ titre }: { titre: string }) {
  return (
    <>
      <EntetePage titre={titre} />
      <p className="rounded-lg bg-card p-4 text-[15px] text-muted-foreground">
        Bientôt ici.
      </p>
    </>
  );
}
