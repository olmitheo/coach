import { X } from "lucide-react";
import { useState } from "react";
import { Carte } from "@/components/carte";
import { Confirmation } from "@/components/confirmation";
import { MessageFormulaire } from "@/components/message-formulaire";
import { dateLongue } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import type { Pesee } from "@/lib/types";

const NOMBRE = 10;

export function DernieresPesees({ compte, pesees }: { compte: string; pesees: Pesee[] }) {
  const { attente, message, enregistrer } = useEnregistrer(compte);
  const [aSupprimer, setASupprimer] = useState<Pesee | null>(null);
  const recentes = pesees.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, NOMBRE);

  function supprimer({ date }: Pesee) {
    setASupprimer(null);
    void enregistrer([{ table: "pesees", action: "supprimer", cle: date }], "Pesée supprimée.");
  }

  return (
    <Carte titre="Dernières pesées">
      {recentes.length ? (
        <ul className="flex flex-col">
          {recentes.map((p) => (
            <li key={p.date} className="flex min-h-12 items-center justify-between gap-2 border-b text-base last:border-b-0">
              <span className="min-w-0">{dateLongue(p.date)}</span>
              <span className="flex shrink-0 items-center font-medium">
                {fmt(p.kg, 1)} kg
                <button
                  type="button"
                  disabled={attente}
                  onClick={() => setASupprimer(p)}
                  aria-label={`Supprimer la pesée du ${dateLongue(p.date).toLowerCase()}`}
                  className="-mr-3 flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted-foreground">Aucune pesée pour l’instant.</p>
      )}
      <MessageFormulaire {...message} />
      {aSupprimer && (
        <Confirmation
          titre="Supprimer cette pesée ?"
          texte={`${dateLongue(aSupprimer.date)} : ${fmt(aSupprimer.kg, 1)} kg`}
          oui="Supprimer"
          confirmer={() => supprimer(aSupprimer)}
          annuler={() => setASupprimer(null)}
        />
      )}
    </Carte>
  );
}
