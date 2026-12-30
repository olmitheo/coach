import type { ReactNode } from "react";
import { Pli } from "@/components/pli";

/** Une carte qui s'ouvre et se ferme. avant : ce qui reste visible même fermée. */
export function CartePli({ titre, apercu, avant, children }: { titre: string; apercu?: string; avant?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-carte bg-card px-carte py-3 shadow-carte">
      {avant}
      <Pli titre={titre} apercu={apercu}>{children}</Pli>
    </section>
  );
}
