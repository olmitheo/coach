"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { JourEtFlamme } from "@/components/aujourdhui/jour-et-flamme";
import { PalierCourt } from "@/components/aujourdhui/palier-court";
import { PoidsCourt } from "@/components/aujourdhui/poids-court";
import { RecuperationEffort } from "@/components/aujourdhui/recuperation-effort";
import { SeanceDuJour } from "@/components/aujourdhui/seance-du-jour";
import { CarteEnCours } from "@/components/sport/en-cours/carte-en-cours";
import { PanneauxSeance } from "@/components/sport/panneaux-seance";
import { useAujourdhui } from "@/lib/aujourdhui";
import { planDuJour } from "@/lib/calculs/calories";
import { lundiDe } from "@/lib/calculs/dates";
import { enPause, parcoursActif } from "@/lib/calculs/etapes";
import { donneesDuJour } from "@/lib/calculs/jour";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useSeance } from "@/lib/donnees/use-seance";
import { useSport } from "@/lib/donnees/use-sport";
import { useCompte } from "@/lib/horsligne/use-compte";
import { adaptation } from "@/lib/sport/adaptation";

// À part : la table des aliments est lourde, l'accueil s'affiche sans l'attendre
const CarteCalories = dynamic(() => import("@/components/aujourdhui/carte-calories").then((m) => m.CarteCalories), {
  loading: () => <div className="h-60 rounded-carte bg-card" aria-hidden="true" />,
});

// Sans « loading », tout l'écran attendrait
const Rappels = dynamic(() => import("@/components/aujourdhui/rappels").then((m) => m.Rappels), { loading: () => null });

/** Le résumé de la journée. serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Aujourdhui({ serveur, rechargement }: { serveur?: DonneesProfil; rechargement?: boolean }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  const d = useSport(donnees, aujourdhui, aujourdhui && lundiDe(aujourdhui));
  const adapt = useMemo(() => d && adaptation(d), [d]);
  const deroule = useSeance(donnees, d, adapt, aujourdhui, aujourdhui);
  if (!aujourdhui || !donnees?.profil || !d || !adapt || !deroule) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;

  const { profil, pesees, flamme } = donneesDuJour({ ...donnees, profil: donnees.profil }, aujourdhui);
  const vers = (href: string) => ({ href, rechargement });
  const { enCours, commencee, aNoter } = deroule;
  return (
    <div className="flex flex-col gap-ecran">
      <JourEtFlamme aujourdhui={aujourdhui} flamme={flamme} lien={vers("/suivi")} />
      {donnees.whoopEtat && <RecuperationEffort lignes={donnees.whoop} aujourdhui={aujourdhui} lien={vers("/suivi")} />}
      {parcoursActif(profil) && !profil.parcours.atteint && !enPause(profil, aujourdhui) && (
        <PalierCourt profil={profil} pesees={pesees} aujourdhui={aujourdhui} lien={vers("/suivi")} />
      )}
      <CarteCalories plan={planDuJour({ profil, pesees }, aujourdhui)} journal={donnees.journal} perso={donnees.perso} aujourdhui={aujourdhui} lien={vers("/repas")} />
      {enCours && !(commencee && aNoter) && <CarteEnCours enCours={enCours} reprendre={deroule.reprendre} />}
      {profil.sportReglages && <SeanceDuJour deroule={deroule} lien={vers("/sport")} />}
      <Rappels donnees={donnees} profil={profil} flamme={flamme} aujourdhui={aujourdhui} rechargement={rechargement} />
      <PoidsCourt profil={profil} pesees={pesees} aujourdhui={aujourdhui} lien={vers("/suivi")} />
      <PanneauxSeance compte={donnees.compte} d={d} adapt={adapt} jour={aujourdhui} deroule={deroule} />
    </div>
  );
}
