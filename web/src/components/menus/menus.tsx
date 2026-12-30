import { ChangerPlat } from "@/components/menus/changer-plat";
import type { Temps } from "@/components/menus/choix-temps";
import { MaSemaine } from "@/components/menus/ma-semaine";
import { PanneauRecette } from "@/components/menus/panneau-recette";
import { planDuJour } from "@/lib/calculs/calories";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { quandMenus } from "@/lib/donnees/use-menus";
import type { Navigation } from "@/lib/etapes";
import { demandePlat, demandesStyle } from "@/lib/menus/demandes";
import { changerModeMenus, type PlatPropose } from "@/lib/menus/semaine";
import type { DonneesMenus, ModeMenus, RepasId, RepasPrevu } from "@/lib/types";

/** « menu » les distingue des étapes de l'ajout d'un aliment */
export type EtapeMenu = { menu: true } & (
  | { vue: "semaine" }
  /** choix : le plat à enregistrer si on le choisit. Sans lui, on lit seulement. */
  | { vue: "recette"; plat: PlatPropose; choix?: { jour: string; repas: RepasId; prevu: RepasPrevu } }
  | { vue: "changer"; jour: string; repas: RepasId; temps: Temps; graine: string }
);

type Props = {
  compte: string;
  d: DonneesMenus;
  aujourdhui: string;
  etape: EtapeMenu;
  etapes: Navigation<EtapeMenu>;
  voirJour: (jour: string) => void;
};

/** Les panneaux des menus, étape par étape */
export function PanneauxMenus({ compte, d, aujourdhui, etape, etapes, voirJour }: Props) {
  const { avancer, remplacer, reculer, fermer } = etapes;
  const { attente, message, enregistrer } = useEnregistrer(compte);

  const prevoir = (jour: string, repas: RepasId, plat: RepasPrevu | null) =>
    void enregistrer([demandePlat(d.menus, jour, repas, plat, planDuJour(d, aujourdhui).cible)], "", fermer);

  function changerStyle(mode: ModeMenus) {
    const apres = changerModeMenus(d, quandMenus(aujourdhui, crypto.randomUUID()), mode);
    void enregistrer(demandesStyle(d.menus, apres, mode, aujourdhui), mode === "sans" ? "" : "Enregistré. Les menus changent à partir de demain.");
  }

  switch (etape.vue) {
    case "semaine":
      return (
        <MaSemaine
          d={d}
          aujourdhui={aujourdhui}
          voirJour={(jour) => {
            voirJour(jour);
            fermer();
          }}
          changerStyle={changerStyle}
          attente={attente}
          message={message}
          fermer={fermer}
        />
      );
    case "changer": {
      const { jour, repas } = etape;
      return (
        <ChangerPlat
          d={d}
          aujourdhui={aujourdhui}
          jour={jour}
          repas={repas}
          temps={etape.temps}
          graine={etape.graine}
          changerTemps={(temps) => remplacer({ ...etape, temps })}
          ouvrir={(plat, k) => avancer({ menu: true, vue: "recette", plat, choix: { jour, repas, prevu: { r: plat.r.id, k, lignes: plat.lignes } } })}
          rienPrevoir={() => prevoir(jour, repas, null)}
          attente={attente}
          erreur={message.erreur}
          fermer={fermer}
        />
      );
    }
    case "recette": {
      const { plat, choix } = etape;
      return (
        <PanneauRecette
          key={plat.r.id}
          d={d}
          plat={plat}
          choisir={choix && (() => prevoir(choix.jour, choix.repas, choix.prevu))}
          attente={attente}
          erreur={message.erreur}
          retour={choix && reculer}
          fermer={fermer}
        />
      );
    }
  }
}
