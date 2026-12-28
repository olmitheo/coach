import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/** Une ligne qui s'ouvre et se ferme */
export function Pli({ titre, apercu, children }: { titre: string; apercu?: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-1.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[15px] font-medium">{titre}</span>
          {apercu && <span className="block text-sm text-muted-foreground">{apercu}</span>}
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 pt-2">{children}</div>
    </details>
  );
}
