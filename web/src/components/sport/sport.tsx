"use client";

import { useMemo, useState } from "react";
import { Carte } from "@/components/carte";
import { Info } from "@/components/info";
import { MessageFormulaire } from "@/components/message-formulaire";
import { BandeSemaine } from "@/components/sport/bande-semaine";
import { CarteSeance } from "@/components/sport/carte-seance";
import { LienReglages } from "@/components/sport/lien-reglages";
import { ListeExercices } from "@/components/sport/liste-exercices";
import { ActionsSeance } from "@/components/sport/noter/actions-seance";
import { CarteDouleur } from "@/components/sport/noter/carte-douleur";
import { type EtapeNoter, PanneauNoter } from "@/components/sport/noter/panneau-noter";
import { SeanceNotee } from "@/components/sport/noter/seance-notee";
import { NavigationSemaine } from "@/components/sport/navigation-semaine";
import { Tournois } from "@/components/sport/tournois";
import { Button } from "@/components/ui/button";
import { useAujourdhui } from "@/lib/aujourdhui";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { useSport } from "@/lib/donnees/use-sport";
import { useEtapes } from "@/lib/etapes";
import { useCompte } from "@/lib/horsligne/use-compte";
import { adaptation } from "@/lib/sport/adaptation";
import { SEMAINES_LEGERES } from "@/lib/sport/affichage";
import { seanceRealisee, seancesDuJour } from "@/lib/sport/bases";
import { douleursActives } from "@/lib/sport/douleurs";
import { annulerSeance, changerCharges, changerRessenti, leverDouleur, noterSeance } from "@/lib/sport/noter";
import { exercicesACharger } from "@/lib/sport/saisies";
import type { Seance } from "@/lib/types";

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
  const { attente, message, enregistrer } = useEnregistrer(donnees?.compte ?? "");
  const { etape, avancer, remplacer, fermer } = useEtapes<EtapeNoter>();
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
  const notees = seancesDuJour(d.seances, jour);
  const passe = jour <= aujourdhui;
  const aNoter = passe && seance && seance.type !== "repos" && !notees.some((s) => s.statut !== "ajoutee");
  const carnet = { d, lignes: donnees.sport.references, aujourdhui };
  function noter(valeurs: Omit<Seance, "id" | "noteeLe">) {
    const resultat = noterSeance(carnet, valeurs, crypto.randomUUID(), new Date());
    const aDire = resultat.seance.statut !== "fait" || resultat.seance.douleur || resultat.seance.records;
    void enregistrer(resultat.demandes, "", () => (!aDire ? fermer() : (etape ? remplacer : avancer)({ vue: "resultat", resultat })));
  }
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
      <CarteSeance d={d} adapt={adapt} seance={seance} jour={jour} aujourdhui={aujourdhui}>
        {aNoter && (
          <ActionsSeance
            prevu={seance} attente={attente} ouvrir={(vue) => avancer({ vue })}
            pasFaite={() => noter({ date: jour, statut: "pas-faite", type: seance.type, planId: seance.id })}
          />
        )}
        {!etape && <MessageFormulaire erreur={message.erreur} />}
      </CarteSeance>
      {notees.length > 0 && (
        <Carte titre="Ce que tu as fait">
          <ul>
            {notees.map((s) => (
              <SeanceNotee
                key={s.id} seance={s} prevu={seance}
                ressentir={(r) => void enregistrer(changerRessenti(s, r), "")}
                annuler={() => void enregistrer(annulerSeance(carnet, s), "")}
                charges={seanceRealisee(s) && s.type === "muscu" && exercicesACharger(d, s, seance, adapt).length ? () => avancer({ vue: "charges", seance: s }) : undefined}
              />
            ))}
          </ul>
        </Carte>
      )}
      {!!seance?.exercices?.length && <ListeExercices key={jour} d={d} adapt={adapt} seance={seance} jour={jour} />}
      {passe && <Button variant="outline" onClick={() => avancer({ vue: "ajouter" })}>Ajouter une séance non prévue</Button>}
      <Tournois compte={donnees.compte} tournois={d.tournois} lundi={lundi} aujourdhui={aujourdhui} />
      <LienReglages rechargement={rechargement}>Modifier mon sport</LienReglages>
      {etape && (
        <PanneauNoter
          key={etape.vue} etape={etape} d={d} adapt={adapt} prevu={seance} jour={jour} attente={attente} erreur={message.erreur} noter={noter} fermer={fermer}
          noterCharges={(s, charges) => void enregistrer(changerCharges(carnet, s, charges, new Date()), "", fermer)}
        />
      )}
    </div>
  );
}
