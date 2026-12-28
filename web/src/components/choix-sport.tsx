import { LISTE_SPORTS } from "@/lib/calculs/reglages";

export function ChoixSport({ nom, libelle, valeur }: { nom: string; libelle: string; valeur?: string | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={nom} className="text-[15px] font-medium">
        {libelle}
      </label>
      <select
        id={nom}
        name={nom}
        defaultValue={valeur ?? ""}
        className="h-12 w-full rounded-lg border border-input bg-background px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="">Choisis…</option>
        {LISTE_SPORTS.map((sport) => (
          <option key={sport}>{sport}</option>
        ))}
      </select>
    </div>
  );
}
