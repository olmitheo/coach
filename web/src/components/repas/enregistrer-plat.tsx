import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { Button } from "@/components/ui/button";
import { texteQuantite, trouverAliment } from "@/lib/aliments/catalogue";
import { fmt } from "@/lib/calculs/nombres";
import { totalAliments } from "@/lib/calculs/repas";
import { texteMacros } from "@/lib/calculs/textes-repas";
import type { Aliment, LigneJournal } from "@/lib/types";

type Props = {
  nomRepas: string;
  lignes: LigneJournal[];
  perso: Aliment[];
  attente: boolean;
  erreur?: string;
  valider: (nom: string) => void;
  fermer: () => void;
};

/** Garder les aliments d'un repas pour les remettre en un geste un autre jour */
export function EnregistrerPlat({ nomRepas, lignes, perso, attente, erreur, valider, fermer }: Props) {
  const [nom, setNom] = useState(`Mon ${nomRepas.toLowerCase()}`);
  const [probleme, setProbleme] = useState<string>();
  const total = totalAliments(lignes, "mange", perso);

  function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    if (attente) return;
    if (nom.trim()) valider(nom.trim());
    else setProbleme("Donne un nom au plat.");
  }
  return (
    <Panneau titre="Enregistrer le plat" fermer={fermer}>
      <form noValidate onSubmit={envoyer} className="flex flex-col gap-ecran">
        <Champ
          nom="nom-plat"
          libelle="Nom du plat"
          maxLength={60}
          autoComplete="off"
          value={nom}
          onChange={(e) => {
            setNom(e.target.value);
            setProbleme(undefined);
          }}
        />
        <ul className="flex flex-col text-base">
          {lignes.map((l) => {
            const a = trouverAliment(l.alimentId, perso);
            return (
              <li key={l.id} className="flex justify-between gap-3 border-b py-2.5 last:border-b-0">
                <span className="min-w-0">{a?.nom}</span>
                <span className="shrink-0 text-muted-foreground">{l.portion ?? texteQuantite(a, l.mange ?? 0)}</span>
              </li>
            );
          })}
        </ul>
        <p className="text-base text-muted-foreground">
          Total : {fmt(Math.round(total.kcal))} kcal · {texteMacros(total)}. Tu le retrouveras en haut de la recherche.
        </p>
        <MessageFormulaire erreur={probleme ?? erreur} />
        <Button type="submit" disabled={attente}>{attente ? "Un instant…" : "Enregistrer"}</Button>
      </form>
    </Panneau>
  );
}
