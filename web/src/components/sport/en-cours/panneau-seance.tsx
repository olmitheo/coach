import { useState } from "react";
import { Carte } from "@/components/carte";
import { Confirmation } from "@/components/confirmation";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { LigneSerie } from "@/components/sport/en-cours/ligne-serie";
import { Button } from "@/components/ui/button";
import { useBrouillon } from "@/lib/donnees/use-brouillon";
import { useEcranAllume } from "@/lib/donnees/use-ecran-allume";
import { changerSerie } from "@/lib/sport/seance-en-cours";
import { REPOS_CIRCUIT, REPOS_TOUR, texteRepos } from "@/lib/sport/seances";
import type { SeanceEnCours } from "@/lib/types";

type Props = { compte: string; enCours: SeanceEnCours; terminer: () => void; abandonner: () => void; fermer: () => void };

/** Pendant une séance de muscu : cocher ses séries, ou ses tours. Fermer le panneau ne l'arrête pas. */
export function PanneauSeance({ compte, enCours, terminer, abandonner, fermer }: Props) {
  const { brouillon: b, changer, erreur } = useBrouillon(compte, enCours);
  const [question, setQuestion] = useState(false);
  useEcranAllume();
  const tours = Math.max(0, ...b.exercices.map((e) => e.series.length));
  return (
    <Panneau titre={b.titre} fermer={fermer}>
      <p className="text-base text-muted-foreground">
        Coche chaque {b.circuit ? "exercice fait" : "série faite"}. Corrige {b.circuit ? "" : "la charge ou "}les répétitions si tu as fait autrement.
      </p>
      {b.circuit
        ? Array.from({ length: tours }, (_, n) => (
            <Carte key={n} titre={`Tour ${n + 1}`}>
              {n === 0 && <p className="text-base text-muted-foreground">Repos : {texteRepos(REPOS_CIRCUIT)} entre les exercices, {texteRepos(REPOS_TOUR)} entre les tours</p>}
              <ul className="flex flex-col gap-2">
                {b.exercices.filter((e) => e.series[n]).map((e) => (
                  <LigneSerie key={e.id} libelle={e.nom} nom={`${e.nom}, tour ${n + 1}`} serie={e.series[n]} avecKg={false} reps={e.reps} changer={(x) => void changer((y) => changerSerie(y, e.id, n, x))} />
                ))}
              </ul>
            </Carte>
          ))
        : b.exercices.map((e) => (
            <Carte key={e.id} titre={e.nom}>
              <p className="text-base text-muted-foreground">{e.series.length} × {e.reps}{e.repos ? ` · repos ${texteRepos(e.repos)}` : ""}</p>
              <ul className="flex flex-col gap-2">
                {e.series.map((s, n) => (
                  <LigneSerie key={n} libelle={String(n + 1)} nom={`${e.nom}, série ${n + 1}`} serie={s} avecKg={e.avecKg} reps={e.reps} changer={(x) => void changer((y) => changerSerie(y, e.id, n, x))} />
                ))}
              </ul>
            </Carte>
          ))}
      <MessageFormulaire erreur={erreur} />
      <div className="flex flex-col gap-2">
        <Button onClick={terminer} className="h-14 text-lg">Terminer la séance</Button>
        <Button variant="link" onClick={() => setQuestion(true)}>Abandonner la séance</Button>
      </div>
      {question && <Confirmation titre="Abandonner la séance ?" texte="Ce qui est coché sera perdu." oui="Abandonner" non="Continuer la séance" confirmer={abandonner} annuler={() => setQuestion(false)} />}
    </Panneau>
  );
}
