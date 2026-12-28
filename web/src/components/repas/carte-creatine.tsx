import { Carte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";

type Props = { compte: string; suivie: boolean; prise: boolean; jour: string; aujourdhui: string };

/** La créatine : 0 kcal, on coche seulement les jours où elle est prise */
export function CarteCreatine({ compte, suivie, prise, jour, aujourdhui }: Props) {
  const { attente, message, enregistrer } = useEnregistrer(compte);
  const suivre = (oui: boolean) => enregistrer([{ table: "profils", action: "poser", cle: "creatine", valeur: { suivie: oui } }], "");

  if (!suivie)
    return (
      <div className="flex flex-col items-center">
        <Button variant="link" disabled={attente} onClick={() => suivre(true)}>Suivre ma créatine</Button>
        <MessageFormulaire erreur={message.erreur} />
      </div>
    );
  return (
    <Carte titre="Créatine">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
        <input
          type="checkbox"
          checked={prise}
          disabled={attente}
          onChange={(e) => enregistrer([{ table: "creatine_jours", action: "poser", cle: jour, valeur: { prise: e.target.checked } }], "")}
          className="size-6 shrink-0 accent-primary"
        />
        {jour === aujourdhui ? "Prise aujourd’hui" : "Prise ce jour-là"}
      </label>
      <MessageFormulaire erreur={message.erreur} />
      <Button variant="link" className="-ml-4 self-start" disabled={attente} onClick={() => suivre(false)}>Ne plus l’afficher</Button>
    </Carte>
  );
}
