/** « Protéines        140 g » : à mettre dans une balise <dl> */
export function LigneValeur({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2.5 text-[15px] last:border-b-0">
      <dt className="text-muted-foreground">{nom}</dt>
      <dd className="min-w-0 text-right font-medium">{valeur}</dd>
    </div>
  );
}
