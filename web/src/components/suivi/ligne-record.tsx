import { dateCourte } from "@/lib/calculs/dates";

/** À mettre dans une balise <dl> */
export function LigneRecord({ nom, date, valeur }: { nom: string; date: string; valeur: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b py-2.5 text-base last:border-b-0">
      <dt className="min-w-0">
        {nom}
        <span className="block text-muted-foreground">{dateCourte(date)}</span>
      </dt>
      <dd className="shrink-0 font-medium">{valeur}</dd>
    </div>
  );
}
