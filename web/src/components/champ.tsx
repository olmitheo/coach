import type { ComponentProps } from "react";

type Props = ComponentProps<"input"> & {
  nom: string;
  libelle: string;
  aide?: string;
  /** « kg », « cm »… affiché à droite dans le champ */
  unite?: string;
  facultatif?: boolean;
};

export function Champ({ nom, libelle, aide, unite, facultatif, ...reste }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={nom} className="text-[15px] font-medium">
        {libelle}
        {facultatif && (
          <span className="font-normal text-muted-foreground"> (facultatif)</span>
        )}
      </label>
      <div className="relative">
        <input
          id={nom}
          name={nom}
          aria-describedby={aide ? `${nom}-aide` : undefined}
          className={`h-12 w-full min-w-0 rounded-lg border border-input bg-background px-3.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 ${unite ? "pr-13" : ""}`}
          {...reste}
        />
        {unite && (
          <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[15px] text-muted-foreground">
            {unite}
          </span>
        )}
      </div>
      {aide && (
        <p id={`${nom}-aide`} className="text-sm text-muted-foreground">
          {aide}
        </p>
      )}
    </div>
  );
}
