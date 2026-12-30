"use client";

import { useMemo, useState } from "react";
import { Carte } from "@/components/carte";
import { Confirmation } from "@/components/confirmation";
import { Info } from "@/components/info";
import { MessageFormulaire } from "@/components/message-formulaire";
import { BandeSemaine } from "@/components/sport/bande-semaine";
import { CarteNiveau } from "@/components/sport/carte-niveau";
import { CarteSeance } from "@/components/sport/carte-seance";
import { CarteEnCours } from "@/components/sport/en-cours/carte-en-cours";
import { PanneauFin } from "@/components/sport/en-cours/panneau-fin";
import { PanneauSeance } from "@/components/sport/en-cours/panneau-seance";
import { SeancePartie } from "@/components/sport/en-cours/partie";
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
import { propositionNiveau } from "@/lib/sport/niveaux";
import { annulerSeance, changerCharges, changerRessenti, leverDouleur, noterSeance } from "@/lib/sport/noter";
import { commencer, demandeBrouillon, demandeFermer } from "@/lib/sport/seance-en-cours";
import { exercicesACharger } from "@/lib/sport/saisies";
import type { Seance, SeanceEnCours } from "@/lib/types";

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
  const { etape, avancer, remplacer, reculer, fermer } = useEtapes<EtapeNoter | { vue: "seance" } | { vue: "fin"; enCours: SeanceEnCours }>();
  /** Une séance d'un autre jour est en cours : la remplacer ? */
  const [aRemplacer, setRemplacer] = useState(false);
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
  const { enCours } = donnees.sport;
  const commencee = !!enCours && enCours.donnees.date === jour && enCours.donnees.planId === seance?.id;
  /** fin : la séance en cours se termine. Notée autrement, elle se termine aussi. */
  function noter(valeurs: Omit<Seance, "id" | "noteeLe">, fin = commencee && valeurs.statut !== "ajoutee" ? enCours : null) {
    const resultat = noterSeance(carnet, valeurs, fin?.id ?? crypto.randomUUID(), new Date());
    if (fin) resultat.demandes.unshift(demandeFermer(fin.id));
    const aDire = resultat.seance.statut !== "fait" || resultat.seance.douleur || resultat.seance.records;
    void enregistrer(resultat.demandes, "", () => (!aDire ? fermer() : (etape ? remplacer : avancer)({ vue: "resultat", resultat })));
  }
  function demarrer() {
    setRemplacer(false);
    if (!d || !adapt || !seance) return;
    const demandes = [...(enCours ? [demandeFermer(enCours.id)] : []), demandeBrouillon(crypto.randomUUID(), commencer(d, seance, jour, adapt))];
    void enregistrer(demandes, "", () => avancer({ vue: "seance" }));
  }
  const reprendre = () => avancer({ vue: "seance" });
  const avecSeries = seance?.type === "muscu" && commencer(d, seance, jour, adapt).exercices.length > 0;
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
      {enCours && !(commencee && aNoter) && <CarteEnCours enCours={enCours} reprendre={reprendre} />}
      <CarteSeance d={d} adapt={adapt} seance={seance} jour={jour} aujourdhui={aujourdhui}>
        {aNoter && (
          <ActionsSeance
            prevu={seance} attente={attente} ouvrir={(vue) => avancer({ vue })} commencee={commencee}
            commencer={commencee ? reprendre : !avecSeries ? undefined : enCours ? () => setRemplacer(true) : demarrer}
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
      {niveau && <CarteNiveau compte={donnees.compte} niveau={niveau} aujourdhui={aujourdhui} />}
      <Tournois compte={donnees.compte} tournois={d.tournois} lundi={lundi} aujourdhui={aujourdhui} />
      <LienReglages rechargement={rechargement}>Modifier mon sport</LienReglages>
      {aRemplacer && enCours && (
        <Confirmation
          titre="Remplacer la séance en cours ?" texte={`« ${enCours.donnees.titre} » n’est pas terminée. Ce qui y est coché sera perdu.`} oui="Remplacer" non="La garder"
          confirmer={demarrer} annuler={() => setRemplacer(false)}
        />
      )}
      {etape?.vue === "seance" && (enCours ? (
        <PanneauSeance
          key={enCours.id} compte={donnees.compte} enCours={enCours} fermer={fermer} terminer={() => avancer({ vue: "fin", enCours })}
          abandonner={() => void enregistrer([demandeFermer(enCours.id)], "")}
        />
      ) : <SeancePartie fermer={fermer} />)}
      {etape?.vue === "fin" && <PanneauFin enCours={etape.enCours} attente={attente} erreur={message.erreur} noter={(v) => noter(v, etape.enCours)} retour={reculer} fermer={fermer} />}
      {etape && etape.vue !== "seance" && etape.vue !== "fin" && (
        <PanneauNoter
          key={etape.vue} etape={etape} d={d} adapt={adapt} prevu={seance} jour={jour} attente={attente} erreur={message.erreur} noter={noter} fermer={fermer}
          noterCharges={(s, charges) => void enregistrer(changerCharges(carnet, s, charges, new Date()), "", fermer)}
        />
      )}
    </div>
  );
}
