import { X } from "lucide-react";
import { useState } from "react";
import { Confirmation } from "@/components/confirmation";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/calculs/nombres";
import { totalAliments } from "@/lib/calculs/repas";
import type { Aliment, Plat } from "@/lib/types";

type Props = { plats: Plat[]; perso: Aliment[]; ajouter: (p: Plat) => void; supprimer: (p: Plat) => void };

/** Les plats enregistrés : tous leurs aliments s'ajoutent en un geste */
export function MesPlats({ plats, perso, ajouter, supprimer }: Props) {
  const [aSupprimer, setASupprimer] = useState<Plat | null>(null);
  if (!plats.length) return null;
  return (
    <section aria-labelledby="mes-plats">
      <h3 id="mes-plats" className="text-base font-semibold">Mes plats</h3>
      <ul className="flex flex-col">
        {plats.map((p) => (
          <li key={p.id} className="flex items-center gap-2 border-b last:border-b-0">
            <button
              type="button"
              onClick={() => ajouter(p)}
              className="flex min-h-14 min-w-0 flex-1 flex-col justify-center rounded-md py-2.5 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="font-medium">{p.nom}</span>
              <span className="text-muted-foreground">
                {p.lignes.length} aliment{p.lignes.length > 1 ? "s" : ""} · {fmt(Math.round(totalAliments(p.lignes, "mange", perso).kcal))} kcal
              </span>
            </button>
            <Button variant="ghost" size="icon" className="-mr-3 text-muted-foreground" aria-label={`Supprimer le plat ${p.nom}`} onClick={() => setASupprimer(p)}>
              <X aria-hidden="true" className="size-5" />
            </Button>
          </li>
        ))}
      </ul>
      {aSupprimer && (
        <Confirmation
          titre="Supprimer ce plat ?"
          texte={`« ${aSupprimer.nom} » sera retiré de tes plats. Tes repas déjà notés ne changent pas.`}
          oui="Supprimer"
          confirmer={() => {
            supprimer(aSupprimer);
            setASupprimer(null);
          }}
          annuler={() => setASupprimer(null)}
        />
      )}
    </section>
  );
}
