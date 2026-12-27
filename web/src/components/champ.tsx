import type { ComponentProps } from "react";

type Props = ComponentProps<"input"> & { nom: string; libelle: string; aide?: string };

export function Champ({ nom, libelle, aide, ...reste }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={nom} className="text-[15px] font-medium">
        {libelle}
      </label>
      <input
        id={nom}
        name={nom}
        aria-describedby={aide ? `${nom}-aide` : undefined}
        className="h-12 w-full rounded-lg border border-input bg-background px-3.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...reste}
      />
      {aide && (
        <p id={`${nom}-aide`} className="text-sm text-muted-foreground">
          {aide}
        </p>
      )}
    </div>
  );
}
