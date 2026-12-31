import { useState } from "react";
import { Confirmation } from "@/components/confirmation";
import { Pli } from "@/components/pli";
import { Button } from "@/components/ui/button";
import { RESSENTIS, seanceRealisee } from "@/lib/sport/bases";
import { detailsReel, texteReel } from "@/lib/sport/texte-reel";
import type { Ressenti, Seance, SeancePrevue } from "@/lib/types";

type Props = {
  seance: Seance; prevu: SeancePrevue | undefined;
  ressentir: (r: Ressenti) => void; annuler: () => void;
  /** Absent : aucune charge à noter */
  charges?: () => void;
  /** Absent : ce n'est pas une séance Whoop prise pour la séance prévue */
  enPlus?: () => void;
};

/** Une séance notée : ce qui a été fait, le ressenti, les charges, et de quoi l'annuler */
export function SeanceNotee({ seance: s, prevu, ressentir, annuler, charges, enPlus }: Props) {
  const [question, setQuestion] = useState(false);
  const [nom, ...infos] = texteReel(s).split(" · ");
  const details = detailsReel(s, prevu);
  return (
    <li className="flex flex-col gap-3 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 pt-2 text-base">
          <strong className="block font-semibold">{nom}</strong>
          {infos.length > 0 && <span className="block text-muted-foreground">{infos.join(" · ")}</span>}
        </p>
        <Button variant="link" className="-mr-4" onClick={() => setQuestion(true)}>Annuler</Button>
      </div>
      {s.records?.map((r) => <p key={r} className="text-base font-medium">Record : {r}</p>)}
      {seanceRealisee(s) && (
        <div role="group" aria-label="Ressenti" className="grid grid-cols-3 gap-1 rounded-lg border p-1">
          {Object.entries(RESSENTIS).map(([id, texte]) => (
            <button
              key={id} type="button" aria-pressed={s.ressenti === id} onClick={() => ressentir(id as Ressenti)}
              className="min-h-11 rounded-md text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {texte}
            </button>
          ))}
        </div>
      )}
      {details.length > 0 && (
        <Pli titre="Voir ce que j’ai noté" apercu={details[0]}>
          <ul className="flex flex-col gap-1 text-base">{details.map((x) => <li key={x}>{x}</li>)}</ul>
        </Pli>
      )}
      {charges && <Button variant="outline" onClick={charges}>{s.charges ? "Modifier mes charges" : "Noter mes charges"}</Button>}
      {enPlus && <Button variant="outline" onClick={enPlus}>Ce n’était pas ma séance prévue</Button>}
      {question && (
        <Confirmation
          titre="Annuler cette séance ?" texte="Ce qui a été noté sera effacé. Tes charges et ton allure d’avant reviennent, et la suite de la semaine se réorganise." oui="Effacer la séance" non="Garder la séance"
          confirmer={() => {
            setQuestion(false);
            annuler();
          }}
          annuler={() => setQuestion(false)}
        />
      )}
    </li>
  );
}
