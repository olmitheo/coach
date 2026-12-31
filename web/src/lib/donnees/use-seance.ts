"use client";

import { useState } from "react";
import type { EtapeNoter } from "@/components/sport/noter/panneau-noter";
import { useEtapes } from "@/lib/etapes";
import type { CompteAffiche } from "@/lib/horsligne/use-compte";
import type { Adaptation } from "@/lib/sport/adaptation";
import { seancesDuJour } from "@/lib/sport/bases";
import { demandeVersion } from "@/lib/sport/demandes";
import { noterSeance } from "@/lib/sport/noter";
import { choixRecupPossible, recuperationDu } from "@/lib/sport/whoop";
import { commencer, demandeBrouillon, demandeFermer } from "@/lib/sport/seance-en-cours";
import { lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, Seance, SeanceEnCours } from "@/lib/types";
import { useEnregistrer } from "./use-enregistrer";

type Etape = EtapeNoter | { vue: "seance" } | { vue: "fin"; enCours: SeanceEnCours };
export type Deroule = NonNullable<ReturnType<typeof useSeance>>;

/** La séance d'un jour, de « Commencer » à « C'est noté ». Les écrans Sport et Aujourd'hui, avec <PanneauxSeance>. */
export function useSeance(donnees: CompteAffiche | null, d: DonneesSport | null, adapt: Adaptation | null, aujourdhui: string | null, jour: string | null) {
  const { attente, message, enregistrer } = useEnregistrer(donnees?.compte ?? "");
  const { etape, avancer, remplacer, reculer, fermer } = useEtapes<Etape>();
  /** Une séance d'un autre jour est en cours : la remplacer ? */
  const [aRemplacer, setRemplacer] = useState(false);
  if (!donnees || !d || !adapt || !aujourdhui || !jour) return null;

  const seance = d.plansSport[lundiDe(jour)]?.jours[jour];
  const notees = seancesDuJour(d.seances, jour);
  const aNoter = jour <= aujourdhui && !!seance && seance.type !== "repos" && !notees.some((s) => s.statut !== "ajoutee");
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
    if (!d || !adapt || !seance || !jour) return;
    const demandes = [...(enCours ? [demandeFermer(enCours.id)] : []), demandeBrouillon(crypto.randomUUID(), commencer(d, seance, jour, adapt))];
    void enregistrer(demandes, "", () => avancer({ vue: "seance" }));
  }
  const reprendre = () => avancer({ vue: "seance" });
  const avecSeries = seance?.type === "muscu" && commencer(d, seance, jour, adapt).exercices.length > 0;
  const plan = d.plansSport[lundiDe(jour)];
  const version = plan && donnees.whoopEtat && !commencee ? choixRecupPossible(plan, d.seances, donnees.whoop, jour, aujourdhui) : null;
  return {
    /** Récupération basse : la séance d'aujourd'hui peut s'alléger, ou redevenir normale */
    version: version && {
      choix: version, recuperation: recuperationDu(donnees.whoop, jour)?.score,
      changer: () => void enregistrer(demandeVersion(d, jour, version, donnees.sport.semainesLe, new Date()), ""),
    },
    jour, seance, notees, aNoter, carnet, enCours, commencee, attente, erreur: message.erreur, enregistrer,
    etape, avancer, reculer, fermer, noter, demarrer, reprendre,
    /** Seulement pour une séance de muscu avec des exercices */
    commencer: commencee ? reprendre : !avecSeries ? undefined : enCours ? () => setRemplacer(true) : demarrer,
    aRemplacer, garder: () => setRemplacer(false),
  };
}
