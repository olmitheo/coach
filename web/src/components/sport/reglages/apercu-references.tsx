import { Carte } from "@/components/carte";
import { apercuReferences, lireReferences, type TextesReferences } from "@/lib/sport/reglages";
import type { NiveauSport } from "@/lib/types";

/** Ce que l'appli déduit des valeurs tapées, en direct */
export function ApercuReferences({ textes, niveau }: { textes: TextesReferences; niveau: NiveauSport }) {
  const lignes = apercuReferences(lireReferences(textes).valeurs, niveau);
  if (!lignes.length) return null;
  return (
    <Carte titre="Ce que l’appli en déduit">
      <dl className="-my-2.5">
        {lignes.map((l) => (
          <div key={l.nom} className="flex items-baseline justify-between gap-4 border-b py-2.5 text-base last:border-b-0">
            <dt className="text-muted-foreground">{l.nom}</dt>
            <dd className="shrink-0 text-right font-medium">{l.valeur}</dd>
          </div>
        ))}
      </dl>
    </Carte>
  );
}
