"use client";

import { useMemo, useState } from "react";
import { Carte } from "@/components/carte";
import { Info } from "@/components/info";
import { BandeSemaine } from "@/components/sport/bande-semaine";
import { CarteSeance } from "@/components/sport/carte-seance";
import { LienReglages } from "@/components/sport/lien-reglages";
import { ListeExercices } from "@/components/sport/liste-exercices";
import { NavigationSemaine } from "@/components/sport/navigation-semaine";
import { Tournois } from "@/components/sport/tournois";
import { useAujourdhui } from "@/lib/aujourdhui";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useSport } from "@/lib/donnees/use-sport";
import { useCompte } from "@/lib/horsligne/use-compte";
import { adaptation } from "@/lib/sport/adaptation";
import { SEMAINES_LEGERES } from "@/lib/sport/affichage";

const AVANT_MAX = -8;
const APRES_MAX = 1;

/** serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Sport({ serveur, rechargement }: { serveur?: DonneesProfil; rechargement?: boolean }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  /** 0 : cette semaine, -1 : la précédente, 1 : la suivante */
  const [decalage, setDecalage] = useState(0);
  const [choisi, setChoisi] = useState<string | null>(null);
  const lundi = aujourdhui && ajouterJours(lundiDe(aujourdhui), 7 * decalage);
  const d = useSport(donnees, aujourdhui, lundi);
  const adapt = useMemo(() => d && adaptation(d), [d]);
  if (!aujourdhui || !lundi || !donnees || !d || !adapt) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  if (!d.profil.sportReglages)
    return (
      <Carte titre="Ta semaine de sport">
        <p className="text-base">L’appli construira ta semaine toute seule, à partir de quelques réglages : séances par semaine, matériel, niveau.</p>
        <LienReglages rechargement={rechargement} principal>Régler mon sport</LienReglages>
      </Carte>
    );

  const jour = choisi && lundiDe(choisi) === lundi ? choisi : decalage === 0 ? aujourdhui : lundi;
  const plan = d.plansSport[lundi] ?? { jours: {} };
  const seance = plan.jours[jour];
  const legere = plan.allegee && SEMAINES_LEGERES[plan.allegee];
  const vers = (n: number) => () => setDecalage(decalage + n);
  return (
    <div className="flex flex-col gap-ecran">
      <div className="flex flex-col gap-2">
        <NavigationSemaine lundi={lundi} precedente={decalage > AVANT_MAX ? vers(-1) : null} suivante={decalage < APRES_MAX ? vers(1) : null} />
        <BandeSemaine plan={plan} lundi={lundi} jour={jour} aujourdhui={aujourdhui} choisir={setChoisi} />
        {legere && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-base font-medium">{legere.nom}</p>
            <Info titre="Semaine plus légère" textes={[legere.pourquoi]} />
          </div>
        )}
      </div>
      <CarteSeance d={d} adapt={adapt} seance={seance} jour={jour} aujourdhui={aujourdhui} />
      {!!seance?.exercices?.length && <ListeExercices key={jour} d={d} adapt={adapt} seance={seance} jour={jour} />}
      <Tournois compte={donnees.compte} tournois={d.tournois} lundi={lundi} aujourdhui={aujourdhui} />
      <LienReglages rechargement={rechargement}>Modifier mon sport</LienReglages>
    </div>
  );
}
