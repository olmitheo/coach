"use client";

import { useEffect, useState } from "react";
import { RepasSemaine } from "@/components/bilan/repas-semaine";
import { Carte } from "@/components/carte";
import { AjusterQuantites } from "@/components/menus/ajuster-quantites";
import { NavigationSemaine } from "@/components/sport/navigation-semaine";
import { useAujourdhui } from "@/lib/aujourdhui";
import { propositionAjustement } from "@/lib/calculs/ajustement";
import { bilanSemaine, messageCoach, phraseAjustement } from "@/lib/calculs/bilan";
import { ajouterJours, jourSemaine, lundiDe } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { phrasePoids } from "@/lib/calculs/textes-bilan";
import { garder } from "@/lib/donnees/garder";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { useJoursAnciens } from "@/lib/donnees/use-jours-anciens";
import { useMenus } from "@/lib/donnees/use-menus";
import { useCompte } from "@/lib/horsligne/use-compte";

/** serveur : la lecture du compte. Sans elle, la copie du téléphone. */
export function Bilan({ serveur }: { serveur?: DonneesProfil }) {
  const aujourdhui = useAujourdhui();
  const donnees = useCompte(serveur);
  const d = useMenus(donnees, aujourdhui);
  /** 0 : cette semaine, -1 : la précédente… */
  const [decalage, setDecalage] = useState(0);
  const lundi = aujourdhui && ajouterJours(lundiDe(aujourdhui), 7 * decalage);
  // La semaine commence avant la copie du téléphone : on la lit entière dans le compte
  const ancienne = !!lundi && !!donnees && lundi < donnees.journalDepuis;
  const journalAncien = useJoursAnciens(ancienne ? lundi : null, ancienne ? ajouterJours(lundi, 6) : null);

  // Le bilan du dimanche est ouvert : l'accueil n'a plus à le rappeler
  const compte = donnees?.compte;
  const vuLe = donnees?.bilanVu;
  const aNoter = !!aujourdhui && jourSemaine(aujourdhui) === 6 && vuLe !== aujourdhui;
  useEffect(() => {
    if (compte && aujourdhui && aNoter) void garder(compte, [{ table: "profils", action: "poser", cle: "bilanVu", valeur: aujourdhui }]);
  }, [compte, aujourdhui, aNoter]);

  if (!aujourdhui || !lundi || !donnees || !d) return <div className="h-96 rounded-carte bg-card" aria-hidden="true" />;
  const pret = !ancienne || !!journalAncien;
  const b = bilanSemaine({ ...d, journal: ancienne ? (journalAncien ?? {}) : d.journal }, lundi, aujourdhui);

  return (
    <div className="flex flex-col gap-ecran">
      <NavigationSemaine lundi={lundi} precedente={() => setDecalage(decalage - 1)} suivante={decalage < 0 ? () => setDecalage(decalage + 1) : null} />
      {pret && (
        <Carte titre="Le mot de la semaine">
          <p className="text-base">{messageCoach(b, d.profil.objectif)}</p>
        </Carte>
      )}
      <Carte titre="Poids">
        {b.poids && <p className="text-xl font-semibold">{fmt(b.poids.kg, 1)} kg en moyenne</p>}
        <p className="text-base text-muted-foreground">{phrasePoids(b)}</p>
      </Carte>
      {pret ? <RepasSemaine bilan={b} ancienne={b.complete && decalage < 0} /> : (
        <Carte titre="Repas">
          <p role="status" className="text-base text-muted-foreground">
            {journalAncien === null ? "Cette semaine a plus de 60 jours : il faut Internet pour lire ses repas." : "Lecture de cette semaine…"}
          </p>
        </Carte>
      )}
      {decalage === 0 && (
        <>
          <AjusterQuantites compte={donnees.compte} d={d} aujourdhui={aujourdhui} />
          <Carte titre="Semaine prochaine">
            <p className="text-xl font-semibold">{fmt(b.plan.cible)} kcal par jour</p>
            <p className="text-base">{phraseAjustement(b)}</p>
            {propositionAjustement({ ...d, derniereProposition: donnees.derniereProposition }, aujourdhui) && (
              <p className="text-base">Une proposition d’ajustement plus précise, d’après tes 14 derniers jours, t’attend sur l’écran Aujourd’hui.</p>
            )}
          </Carte>
        </>
      )}
    </div>
  );
}
