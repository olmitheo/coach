import { X } from "lucide-react";
import { useRef, useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { enGrammes } from "@/lib/aliments/catalogue";
import { lireNombre } from "@/lib/calculs/nombres";
import { nutriments } from "@/lib/calculs/repas";
import { quantiteTapee, texteInfo, texteMacros } from "@/lib/calculs/textes-repas";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { Aliment, LigneJournal } from "@/lib/types";

const GRAMMES_MAX = 20_000; // la limite de la base

type Props = {
  compte: string;
  ligne: LigneJournal;
  aliment?: Aliment;
  lecture?: boolean;
  /** Ce qu'il faut enregistrer pour cette quantité (null : effacée) */
  noter: (mange: number | null) => DemandeHorsLigne[];
  retirer: () => void;
};

/** Un aliment noté ou prévu : sa quantité se corrige sur place, et s'enregistre toute seule */
export function LigneAliment({ compte, ligne, aliment, lecture, noter, retirer }: Props) {
  const { message, enregistrer } = useEnregistrer(compte);
  const [saisie, setSaisie] = useState<string | null>(null); // null : personne n'est en train de taper
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nom = aliment?.nom ?? "Aliment supprimé";
  const unite = aliment?.boisson ? "ml" : "g";

  async function garder(texte: string) {
    clearTimeout(minuteur.current);
    const nombre = lireNombre(texte);
    if (nombre === null && texte.trim()) return; // illisible : l'ancienne quantité reste
    const mange = nombre === null ? null : Math.min(GRAMMES_MAX, Math.max(0, enGrammes(nombre, aliment?.boisson)));
    if (mange === ligne.mange) return;
    const demandes = noter(mange);
    if (demandes.length) await enregistrer(demandes, "");
  }

  function taper(texte: string) {
    setSaisie(texte);
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => void garder(texte), 500);
  }

  return (
    <li className="flex flex-col gap-2 border-b py-3 last:border-b-0">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 text-base">
          <p className="font-medium">{nom}</p>
          <p className="text-muted-foreground">{texteInfo(ligne, aliment)}</p>
          {aliment && !!ligne.mange && <p className="text-muted-foreground">{texteMacros(nutriments(aliment, ligne.mange))}</p>}
        </div>
        {!lecture && (
          <>
            <div className="relative w-24 shrink-0">
              <input
                inputMode="decimal"
                autoComplete="off"
                aria-label={`${nom}, ${aliment?.boisson ? "bu en millilitres" : "mangé en grammes"}`}
                value={saisie ?? quantiteTapee(ligne.mange, aliment)}
                placeholder={ligne.prevu ? "–" : "0"}
                onFocus={(e) => e.target.select()}
                onChange={(e) => taper(e.target.value)}
                onBlur={async (e) => {
                  await garder(e.target.value);
                  setSaisie(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className="h-11 w-full rounded-lg border border-input bg-background pr-9 pl-2 text-right outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-base text-muted-foreground">{unite}</span>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Retirer ${nom}`} onClick={retirer} className="-mr-3 text-muted-foreground">
              <X aria-hidden="true" className="size-5" />
            </Button>
          </>
        )}
      </div>
      <MessageFormulaire erreur={message.erreur} />
    </li>
  );
}
