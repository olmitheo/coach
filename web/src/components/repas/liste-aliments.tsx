import { Plus } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { quantiteRapide, type QuantitePrete } from "@/lib/aliments/recents";
import { fmt } from "@/lib/calculs/nombres";
import { nutriments } from "@/lib/calculs/repas";
import { texteValeurs } from "@/lib/calculs/textes-repas";
import type { Aliment, Recent } from "@/lib/types";

export type ActionsListe = {
  recents: Recent[];
  poidsUnites: Record<string, number>;
  choisir: (a: Aliment) => void;
  /** Ajoute tout de suite, sans passer par la quantité */
  ajouterVite: (a: Aliment, q: QuantitePrete) => void;
};
type Props = ActionsListe & { titre?: string; aliments: Aliment[] };

/** Des aliments à choisir. Une boisson ou un complément a aussi un bouton « + 1 dose ». */
export function ListeAliments({ titre, aliments, recents, poidsUnites, choisir, ajouterVite }: Props) {
  const id = useId();
  if (!aliments.length) return null;
  return (
    <section aria-labelledby={titre && id}>
      {titre && <h3 id={id} className="text-base font-semibold">{titre}</h3>}
      <ul className="flex flex-col">
        {aliments.map((a) => {
          const q = a.boisson || a.type === "complement" ? quantiteRapide(a, recents, poidsUnites) : null;
          const n = q && nutriments(a, q.grammes);
          return (
            <li key={a.id} className="flex items-center gap-2 border-b last:border-b-0">
              <button
                type="button"
                onClick={() => choisir(a)}
                className="flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-md py-2.5 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-medium">{a.nom}</span>
                <span className="text-muted-foreground">
                  {n ? `${fmt(Math.round(n.kcal))} kcal${a.type === "complement" ? ` · ${fmt(n.p)} g de protéines` : ""}` : texteValeurs(a, poidsUnites)}
                </span>
              </button>
              {q && (
                <Button variant="outline" className="max-w-[45%]" aria-label={`Ajouter ${q.texte} de ${a.nom}`} onClick={() => ajouterVite(a, q)}>
                  <Plus aria-hidden="true" />
                  <span className="truncate">{q.texte}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
