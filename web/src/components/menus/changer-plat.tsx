import { useMemo } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { CartePlat } from "@/components/menus/carte-plat";
import { ChoixTemps, type Temps } from "@/components/menus/choix-temps";
import { Panneau } from "@/components/panneau";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/calculs/nombres";
import { quandMenus } from "@/lib/donnees/use-menus";
import { kcalLignes, repasPrevu } from "@/lib/menus/base";
import { RECETTE_PAR_ID } from "@/lib/menus/recettes";
import { ideesPourChanger, type PlatPropose } from "@/lib/menus/semaine";
import type { DonneesMenus, RepasId } from "@/lib/types";

type Props = {
  d: DonneesMenus;
  aujourdhui: string;
  jour: string;
  repas: RepasId;
  temps: Temps;
  /** La même pendant toute la visite : les idées ne bougent pas en revenant d'une recette */
  graine: string;
  changerTemps: (temps: Temps) => void;
  ouvrir: (plat: PlatPropose, k: number) => void;
  rienPrevoir: () => void;
  attente: boolean;
  erreur?: string;
  fermer: () => void;
};

/** Trois autres plats au plus, avec des kcal proches */
export function ChangerPlat({ d, aujourdhui, jour, repas, temps, graine, changerTemps, ouvrir, rienPrevoir, attente, erreur, fermer }: Props) {
  const { k, plats } = useMemo(() => ideesPourChanger(d, quandMenus(aujourdhui, graine), jour, repas, temps), [d, aujourdhui, graine, jour, repas, temps]);
  const prevu = repasPrevu(d.menus, jour, repas);
  return (
    <Panneau titre={prevu ? "Changer de plat" : "Idée de plat"} fermer={fermer}>
      <p className="text-base text-muted-foreground">
        {prevu ? `Prévu : ${RECETTE_PAR_ID.get(prevu.r)?.nom}, ${fmt(Math.round(kcalLignes(prevu.lignes)))} kcal.` : `Environ ${fmt(k)} kcal pour ce repas.`}
      </p>
      <AlerteAllergies profil={d.profil} />
      {repas !== "collation" && <ChoixTemps valeur={temps} changer={changerTemps} />}
      <div aria-live="polite" className="flex flex-col gap-3">
        {plats.map((p) => <CartePlat key={p.r.id} plat={p} ouvrir={() => ouvrir(p, k)} />)}
        {!plats.length && (
          <p className="text-base">
            Aucun autre plat ne convient ici sans se répéter d’un jour à l’autre.{repas !== "collation" && " Essaie l’autre choix."}
          </p>
        )}
      </div>
      <MessageFormulaire erreur={erreur} />
      {prevu && <Button variant="link" onClick={rienPrevoir} disabled={attente}>Ne rien prévoir pour ce repas</Button>}
    </Panneau>
  );
}
