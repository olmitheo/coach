import type { ReactNode } from "react";

type Props = { nom: string; coche?: boolean; changer?: (coche: boolean) => void; children: ReactNode };

/** Une case d'accord, jamais cochée d'avance. Toute la phrase se touche. */
export function CaseAccord({ nom, coche, changer, children }: Props) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base">
      <input
        type="checkbox"
        name={nom}
        value="oui"
        checked={coche}
        onChange={changer && ((e) => changer(e.target.checked))}
        className="mt-0.5 size-6 shrink-0 accent-primary"
      />
      <span className="min-w-0 font-medium">{children}</span>
    </label>
  );
}
