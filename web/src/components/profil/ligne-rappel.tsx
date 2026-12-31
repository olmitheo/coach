import type { ReactNode } from "react";
import { type DefinitionRappel, HEURE_MAX, HEURE_MIN } from "@/lib/notifications/reglages";

type Props = { rappel: DefinitionRappel; reglage: { on: boolean; heure: string }; children?: ReactNode };

/** Un rappel : allumé ou non, et son heure */
export function LigneRappel({ rappel: { id, nom, detail, heure }, reglage, children }: Props) {
  return (
    <li className="flex flex-col gap-2 border-b py-3 first:pt-0 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-3 text-base font-medium">
          <input type="checkbox" name={id} defaultChecked={reglage.on} aria-describedby={`rappel-${id}`} className="size-5 shrink-0 accent-primary" />
          {nom}
        </label>
        {heure && (
          <input
            type="time" name={`heure-${id}`} defaultValue={reglage.heure} min={HEURE_MIN} max={HEURE_MAX} aria-label={`Heure du rappel ${nom}`}
            className="h-11 shrink-0 rounded-lg border border-input bg-background px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        )}
      </div>
      <p id={`rappel-${id}`} className="text-base text-muted-foreground">{detail}</p>
      {children}
    </li>
  );
}
