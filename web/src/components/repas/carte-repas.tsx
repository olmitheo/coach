import { useState } from "react";
import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Pli } from "@/components/pli";
import { LigneAliment } from "@/components/repas/ligne-aliment";
import { Button } from "@/components/ui/button";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { fmt } from "@/lib/calculs/nombres";
import { totalAliments } from "@/lib/calculs/repas";
import { texteMacros } from "@/lib/calculs/textes-repas";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import type { Aliment, LigneJournal, RepasId } from "@/lib/types";

type Props = {
  compte: string;
  jour: string;
  repas: { id: RepasId; nom: string };
  lignes: LigneJournal[];
  perso: Aliment[];
  /** Le repas à remplir maintenant : son bouton est mis en avant */
  suivant: boolean;
  /** Un jour ancien : rien ne se change */
  lecture?: boolean;
  ajouter: () => void;
  garderPlat: () => void;
};

export function CarteRepas({ compte, jour, repas, lignes, perso, suivant, lecture, ajouter, garderPlat }: Props) {
  const { message, enregistrer } = useEnregistrer(compte);
  const [retiree, setRetiree] = useState<LigneJournal | null>(null);
  const nomDe = (l: LigneJournal) => trouverAliment(l.alimentId, perso)?.nom ?? "Aliment supprimé";
  const total = totalAliments(lignes, "mange", perso);

  const retirer = (ligne: LigneJournal) =>
    enregistrer([{ table: "lignes_repas", action: "supprimer", cle: ligne.id }], "", () => setRetiree(ligne));
  const remettre = ({ id, ordre, alimentId, mange, prevu, portion }: LigneJournal) =>
    enregistrer([{
      table: "lignes_repas", action: "poser", cle: id,
      valeur: { jour, repas: repas.id, ordre, aliment_id: alimentId, mange, prevu, portion: portion ?? null },
    }], "", () => setRetiree(null));

  return (
    <Carte titre={repas.nom}>
      {lignes.length > 0 && (
        <>
          <div>
            <p className="text-2xl leading-tight font-semibold">
              {fmt(Math.round(total.kcal))} <span className="text-base font-normal text-muted-foreground">kcal</span>
            </p>
            <p className="text-base text-muted-foreground">{texteMacros(total)}</p>
          </div>
          <Pli titre={`Voir le détail · ${lignes.length} aliment${lignes.length > 1 ? "s" : ""}`} apercu={lignes.map(nomDe).join(", ")}>
            <ul className="flex flex-col">
              {lignes.map((l) => (
                <LigneAliment
                  key={l.id}
                  compte={compte}
                  jour={jour}
                  repas={repas.id}
                  ligne={l}
                  aliment={trouverAliment(l.alimentId, perso)}
                  lecture={lecture}
                  retirer={() => retirer(l)}
                />
              ))}
            </ul>
            {!lecture && lignes.some((l) => l.mange) && (
              <Button variant="link" className="-ml-4 self-start" onClick={garderPlat}>Enregistrer comme plat</Button>
            )}
          </Pli>
        </>
      )}
      {lecture && !lignes.length && <p className="text-base text-muted-foreground">Rien de noté.</p>}
      {retiree && (
        <p role="status" className="flex items-center justify-between gap-2 text-base">
          <span className="min-w-0">{nomDe(retiree)} : retiré.</span>
          <Button variant="link" className="-mr-4" onClick={() => remettre(retiree)}>Annuler</Button>
        </p>
      )}
      <MessageFormulaire erreur={message.erreur} />
      {!lecture && (
        <Button variant={suivant ? "default" : "outline"} onClick={ajouter} aria-label={`Ajouter un aliment : ${repas.nom.toLowerCase()}`}>
          Ajouter
        </Button>
      )}
    </Carte>
  );
}
