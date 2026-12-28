import { useState, type FormEvent } from "react";
import { Carte } from "@/components/carte";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Button } from "@/components/ui/button";
import { dateCourte } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { lirePesee } from "@/lib/calculs/pesees";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import type { Pesee } from "@/lib/types";

type Props = { compte: string; pesees: Pesee[]; aujourdhui: string };

export function FormulairePesee({ compte, pesees, aujourdhui }: Props) {
  const { attente, message, enregistrer, effacerMessage } = useEnregistrer(compte);
  const [kg, setKg] = useState("");
  const [date, setDate] = useState(aujourdhui);
  const [erreur, setErreur] = useState<string>();
  const dejaNotee = pesees.find((p) => p.date === date);

  function modifier(changer: () => void) {
    setErreur(undefined);
    effacerMessage();
    changer();
  }

  function ajouter(evenement: FormEvent) {
    evenement.preventDefault();
    if (attente) return;
    const pesee = lirePesee(date, kg, aujourdhui);
    effacerMessage();
    if (typeof pesee === "string") {
      setErreur(pesee);
      return;
    }
    void enregistrer(
      [{ table: "pesees", action: "poser", cle: pesee.date, valeur: { kg: pesee.kg } }],
      `${fmt(pesee.kg, 1)} kg enregistrés pour le ${dateCourte(pesee.date)}`,
      () => setKg(""),
    );
  }

  return (
    <Carte titre="Me peser">
      <p className="text-base text-muted-foreground">
        Pèse-toi le matin, à jeun. Le poids varie chaque jour avec l’eau et le sel : la moyenne montre la vraie tendance.
      </p>
      <form noValidate onSubmit={ajouter} className="flex flex-col gap-bloc">
        <Champ
          nom="kg"
          libelle="Ton poids"
          unite="kg"
          inputMode="decimal"
          autoComplete="off"
          placeholder="87,5"
          value={kg}
          onChange={(e) => modifier(() => setKg(e.target.value))}
        />
        <Champ
          nom="date"
          libelle="Jour de la pesée"
          type="date"
          max={aujourdhui}
          value={date}
          onChange={(e) => modifier(() => setDate(e.target.value))}
          aide={dejaNotee && `Déjà noté ce jour-là : ${fmt(dejaNotee.kg, 1)} kg. La nouvelle pesée la remplace.`}
        />
        <MessageFormulaire {...(erreur ? { erreur } : message)} />
        <Button type="submit" disabled={attente}>
          {attente ? "Un instant…" : "Ajouter la pesée"}
        </Button>
      </form>
    </Carte>
  );
}
