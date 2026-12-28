import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Pli } from "@/components/pli";
import { Button } from "@/components/ui/button";
import { avecNotes, type Notes } from "@/lib/calculs/reglages-profil";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import { lireAllergies, texteAlerteAllergies } from "@/lib/menus/allergies";
import { phraseCompris, phrasesExclusions } from "@/lib/menus/exclusions";
import { lireRefus } from "@/lib/menus/refus";
import type { Aliment, Profil } from "@/lib/types";

type Props = { compte: string; profil: Profil; perso: Aliment[]; noms: Record<string, string> };

export function AllergiesRefus({ compte, profil, perso, noms }: Props) {
  const enregistrees = { allergies: profil.coachNotes?.allergies ?? "", refus: profil.coachNotes?.refus ?? "" };
  const { attente, message, changer, effacerMessage } = useChangerProfil(compte);
  // Seulement ce qui a été modifié ici : une ligne changée sur un autre appareil n'est jamais écrasée
  const [modifs, setModifs] = useState<Notes>({});
  const notes = { ...enregistrees, ...modifs };
  const modifier = (ligne: Notes) => {
    effacerMessage();
    setModifs({ ...modifs, ...ligne });
  };

  const allergies = lireAllergies(notes.allergies);
  const refus = lireRefus(notes.refus, perso);
  const phrases = phrasesExclusions(avecNotes(profil, notes), perso);
  const alerte = texteAlerteAllergies(allergies);
  // Toujours visible, même section fermée : elle porte sur ce qui est vraiment enregistré
  const alerteEnregistree = texteAlerteAllergies(lireAllergies(enregistrees.allergies));

  function enregistrer(evenement: FormEvent) {
    evenement.preventDefault();
    void changer((p) => avecNotes(p, modifs), "Enregistré.", () => setModifs({}));
  }

  return (
    <section className="flex flex-col rounded-lg bg-card px-4 py-1.5">
      {alerteEnregistree && (
        <p className="mt-2 mb-1 border-l-3 border-depasse pl-3 text-[15px] text-depasse-texte">{alerteEnregistree}</p>
      )}
      <Pli titre="Allergies et aliments refusés" apercu={enregistrees.allergies ? `Allergies : ${enregistrees.allergies}` : "Aucune allergie notée"}>
        <form
          noValidate
          onSubmit={enregistrer}
          className="flex flex-col gap-4 pb-2.5"
        >
          <div className="flex flex-col gap-1.5">
            <Champ nom="allergies" libelle="Mes allergies" maxLength={300} autoComplete="off" value={notes.allergies} onChange={(e) => modifier({ allergies: e.target.value })} placeholder="ex. arachide, lactose" />
            <div aria-live="polite" className="flex flex-col gap-1.5 text-sm">
              {alerte && !(alerte === alerteEnregistree) && <p className="text-depasse-texte">{alerte}</p>}
              <p className="text-muted-foreground empty:hidden">{phraseCompris(notes.allergies, { ids: allergies.ids, inconnus: allergies.inconnues }, noms)}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Champ nom="refus" libelle="Aliments que je refuse" maxLength={300} autoComplete="off" value={notes.refus} onChange={(e) => modifier({ refus: e.target.value })} placeholder="ex. champignons, poisson" />
            <div aria-live="polite" className="flex flex-col gap-1.5 text-sm">
              {refus.inconnus.length > 0 && (
                <p className="text-depasse-texte">
                  Pas reconnu : {refus.inconnus.join(", ")}. Écris-le autrement, sinon les menus n’en tiennent pas compte.
                </p>
              )}
              <p className="text-muted-foreground empty:hidden">{phraseCompris(notes.refus, refus, noms)}</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {[phrases.recettes, phrases.manque, phrases.etiquettes].filter(Boolean).join(" ")}
          </p>
          <MessageFormulaire {...message} />
          <Button type="submit" disabled={attente}>{attente ? "Un instant…" : "Enregistrer"}</Button>
        </form>
      </Pli>
    </section>
  );
}
