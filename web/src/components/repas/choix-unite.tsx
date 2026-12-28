import { textePoidsUnite, type Portion } from "@/lib/aliments/catalogue";

type Props = { unites: Portion[]; choisie: string; boisson: boolean; changer: (cle: string) => void };

/** « 1 œuf ≈ 50 g », « 1 cuillère à soupe ≈ 15 g », ou des grammes */
export function ChoixUnite({ unites, choisie, boisson, changer }: Props) {
  const options = [...unites.map((u) => [u.cle, textePoidsUnite(u)]), ["g", boisson ? "Millilitres" : "Grammes"]];
  return (
    <fieldset>
      <legend className="mb-2 text-base font-medium">Unité</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([cle, texte]) => (
          <label
            key={cle}
            className="flex min-h-11 cursor-pointer items-center rounded-lg border border-input px-3.5 py-1.5 text-base has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input type="radio" name="unite" value={cle} checked={cle === choisie} onChange={() => changer(cle)} className="sr-only" />
            {texte}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
