import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { ChoixUnite } from "@/components/repas/choix-unite";
import { Button } from "@/components/ui/button";
import { portionsPour } from "@/lib/aliments/catalogue";
import { lireNombre } from "@/lib/calculs/nombres";
import { grammesDe, texteApercu, texteFiche, textePortion } from "@/lib/calculs/textes-repas";
import type { Aliment } from "@/lib/types";

export type Quantite = { grammes: number; portion: string | null };
type Props = {
  aliment: Aliment;
  poidsUnites: Record<string, number>;
  attente: boolean;
  erreur?: string;
  valider: (q: Quantite) => void;
  retour: () => void;
  fermer: () => void;
};

/** Deuxième étape : combien. En unités (3 œufs, 1 cuillère à soupe) ou en grammes. */
export function QuantiteAliment({ aliment, poidsUnites, attente, erreur, valider, retour, fermer }: Props) {
  const unites = portionsPour(aliment, poidsUnites);
  const [cle, setCle] = useState(unites[0]?.cle ?? "g");
  const [nombre, setNombre] = useState(unites.length ? "1" : "100");
  const [probleme, setProbleme] = useState<string>();
  const unite = unites.find((u) => u.cle === cle) ?? null;
  const lu = lireNombre(nombre) ?? 0;
  const grammes = grammesDe(lu, aliment, unite);
  const mesure = aliment.boisson ? "ml" : "g";

  function envoyer(evenement: FormEvent) {
    evenement.preventDefault();
    if (attente) return;
    if (!(grammes > 0)) return setProbleme("Indique une quantité, par exemple 100.");
    if (grammes > 20_000) return setProbleme("Cette quantité est trop grande.");
    valider({ grammes, portion: textePortion(lu, unite) });
  }

  return (
    <Panneau titre={aliment.nom} retour={retour} fermer={fermer}>
      <p className="text-base text-muted-foreground">{texteFiche(aliment)}</p>
      <form noValidate onSubmit={envoyer} className="flex flex-col gap-ecran">
        {unites.length > 0 && (
          <div className="flex flex-col gap-2">
            <ChoixUnite
              unites={unites}
              choisie={cle}
              boisson={!!aliment.boisson}
              changer={(nouvelle) => {
                setCle(nouvelle);
                setNombre(nouvelle === "g" ? "100" : "1");
                setProbleme(undefined);
              }}
            />
            {aliment.type !== "complement" && (
              <p className="text-base text-muted-foreground">
                {aliment.boisson ? "Contenances habituelles." : "Poids moyens estimés, pour la partie mangée. Pèse si tu veux être précis."}
              </p>
            )}
          </div>
        )}
        <Champ
          nom="quantite"
          libelle="Quantité"
          unite={unite ? undefined : mesure}
          inputMode="decimal"
          autoComplete="off"
          value={nombre}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setNombre(e.target.value);
            setProbleme(undefined);
          }}
          aide={`${unite ? `${textePortion(lu, unite)} : ` : ""}${texteApercu(aliment, grammes, unite)}`}
        />
        <MessageFormulaire erreur={probleme ?? erreur} />
        <Button type="submit" disabled={attente}>{attente ? "Un instant…" : "Ajouter"}</Button>
      </form>
    </Panneau>
  );
}
