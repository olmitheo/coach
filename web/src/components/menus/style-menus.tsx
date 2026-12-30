import { MODES_MENUS } from "@/lib/menus/base";
import type { ModeMenus } from "@/lib/types";

type Props = { mode: ModeMenus; attente: boolean; changer: (mode: ModeMenus) => void };

/** Le style des menus. Un changement refait les jours à partir de demain. */
export function StyleMenus({ mode, attente, changer }: Props) {
  return (
    <fieldset disabled={attente} className="flex flex-col gap-2">
      <legend className="sr-only">Style des menus</legend>
      {(Object.keys(MODES_MENUS) as ModeMenus[]).map((m) => (
        <label key={m} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-focus-visible:outline-2">
          <input type="radio" name="style-menus" value={m} checked={m === mode} onChange={() => changer(m)} className="mt-1 size-5 shrink-0 accent-primary" />
          <span className="text-base">
            <span className="block font-medium">{MODES_MENUS[m].nom}</span>
            <span className="block text-muted-foreground">{MODES_MENUS[m].texte}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
