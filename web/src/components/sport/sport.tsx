"use client";

import { useMemo, useState } from "react";
import { Carte } from "@/components/carte";
import { Info } from "@/components/info";
import { MessageFormulaire } from "@/components/message-formulaire";
import { BandeSemaine } from "@/components/sport/bande-semaine";
import { CarteNiveau } from "@/components/sport/carte-niveau";
import { CarteSeance } from "@/components/sport/carte-seance";
import { ActivitesWhoop } from "@/components/sport/activites-whoop";
import { CarteEnCours } from "@/components/sport/en-cours/carte-en-cours";
import { LienReglages } from "@/components/sport/lien-reglages";
import { ListeExercices } from "@/components/sport/liste-exercices";
import { ActionsSeance } from "@/components/sport/noter/actions-seance";
import { CarteDouleur } from "@/components/sport/noter/carte-douleur";
import { VersionSeance } from "@/components/sport/version-seance";
import { PanneauxSeance } from "@/components/sport/panneaux-seance";
import { SeanceNotee } from "@/components/sport/noter/seance-notee";
import { NavigationSemaine } from "@/components/sport/navigation-semaine";
import { Tournois } from "@/components/sport/tournois";
import { Button } from "@/components/ui/button";
import { useAujourdhui } from "@/lib/aujourdhui";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useSeance } from "@/lib/donnees/use-seance";
import { useSport } from "@/lib/donnees/use-sport";
import { useCompte } from "@/lib/horsligne/use-compte";
import { adaptation } from "@/lib/sport/adaptation";
import { SEMAINES_LEGERES } from "@/lib/sport/affichage";
import { activitesDuJour, seanceRealisee } from "@/lib/sport/bases";
import { douleursActives } from "@/lib/sport/douleurs";
import { propositionNiveau } from "@/lib/sport/niveaux";
import { annulerSeance, changerRessenti, leverDouleur, mettreEnPlus } from "@/lib/sport/noter";
import { exercicesACharger } from "@/lib/sport/saisies";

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
  const jour = !aujourdhui || !lundi ? null : choisi && lundiDe(choisi) === lundi ? choisi : decalage === 0 ? aujourdhui : lundi;
  const deroule = useSeance(donnees, d, adapt, aujourdhui, jour);
  if (!aujourdhui || !lundi || !jour || !donnees || !d || !adapt || !deroule) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  if (!d.profil.sportReglages)
    return (
      <Carte titre="Ta semaine de sport">
        <p className="text-base">L’appli construira ta semaine toute seule, à partir de quelques réglages : séances par semaine, matériel, niveau.</p>
        <LienReglages rechargement={rechargement} principal>Régler mon sport</LienReglages>
      </Carte>
    );

  const plan = d.plansSport[lundi] ?? { jours: {} };
  const legere = plan.allegee && SEMAINES_LEGERES[plan.allegee];
  const { seance, notees, aNoter, commencee, enCours, etape, avancer, enregistrer, carnet } = deroule;
  const passe = jour <= aujourdhui;
  const niveau = decalage === 0 ? propositionNiveau(d, aujourdhui) : null;
  const vers = (n: number) => () => setDecalage(decalage + n);
  return (
    <div className="flex flex-col gap-ecran">
      <div className="flex flex-col gap-2">
        <NavigationSemaine lundi={lundi} precedente={decalage > AVANT_MAX ? vers(-1) : null} suivante={decalage < APRES_MAX ? vers(1) : null} />
        <BandeSemaine plan={plan} seances={d.seances} lundi={lundi} jour={jour} aujourdhui={aujourdhui} choisir={setChoisi} />
        {legere && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-base font-medium">{legere.nom}</p>
            <Info titre="Semaine plus légère" textes={[legere.pourquoi]} />
          </div>
        )}
      </div>
      {douleursActives(d.seances, jour).map((x) => (
        <CarteDouleur key={x.seanceId} douleur={x} passee={() => void enregistrer(d.seances.filter((s) => s.id === x.seanceId).flatMap((s) => leverDouleur(s, aujourdhui)), "")} />
      ))}
      {enCours && !(commencee && aNoter) && <CarteEnCours enCours={enCours} reprendre={deroule.reprendre} />}
      <CarteSeance d={d} adapt={adapt} seance={seance} jour={jour} aujourdhui={aujourdhui}>
        {seance && aNoter && <ActionsSeance prevu={seance} deroule={deroule} />}
        <VersionSeance deroule={deroule} />
        {!etape && <MessageFormulaire erreur={deroule.erreur} />}
      </CarteSeance>
      {notees.length > 0 && (
        <Carte titre="Ce que tu as fait">
          <ul>
            {notees.map((s) => (
              <SeanceNotee
                key={s.id} seance={s} prevu={seance}
                ressentir={(r) => void enregistrer(changerRessenti(s, r), "")}
                annuler={() => void enregistrer(annulerSeance(carnet, s), "")}
                enPlus={s.source === "whoop" && s.statut === "autre" ? () => void enregistrer(mettreEnPlus(s), "") : undefined}
                charges={seanceRealisee(s) && s.type === "muscu" && exercicesACharger(d, s, seance, adapt).length ? () => avancer({ vue: "charges", seance: s }) : undefined}
              />
            ))}
          </ul>
        </Carte>
      )}
      <ActivitesWhoop activites={activitesDuJour(d.seances, jour)} />
      {!!seance?.exercices?.length && <ListeExercices key={jour} d={d} adapt={adapt} seance={seance} jour={jour} />}
      {passe && <Button variant="outline" onClick={() => avancer({ vue: "ajouter" })}>Ajouter une séance non prévue</Button>}
      {niveau && <CarteNiveau compte={donnees.compte} niveau={niveau} aujourdhui={aujourdhui} />}
      <Tournois compte={donnees.compte} tournois={d.tournois} lundi={lundi} aujourdhui={aujourdhui} />
      <LienReglages rechargement={rechargement}>Modifier mon sport</LienReglages>
      <PanneauxSeance compte={donnees.compte} d={d} adapt={adapt} jour={jour} deroule={deroule} />
    </div>
  );
}
