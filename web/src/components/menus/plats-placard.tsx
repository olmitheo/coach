import { useMemo } from "react";
import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { CartePlat } from "@/components/menus/carte-plat";
import { ChoixRapide } from "@/components/menus/choix-rapide";
import { Panneau } from "@/components/panneau";
import { REPAS } from "@/lib/calculs/noms-repas";
import { fmt } from "@/lib/calculs/nombres";
import { quandMenus } from "@/lib/donnees/use-menus";
import { repasEntame } from "@/lib/menus/base";
import { platsAvecPlacard, repasAProposer, type PlatPlacard } from "@/lib/menus/placard";
import type { DonneesMenus, RepasId } from "@/lib/types";

type Props = {
  d: DonneesMenus;
  aujourdhui: string;
  /** Absent : le prochain repas pas encore noté */
  repas?: RepasId;
  changerRepas: (repas: RepasId) => void;
  ouvrir: (plat: PlatPlacard, repas: RepasId) => void;
  retour: () => void;
  fermer: () => void;
};

/** Des plats pour aujourd'hui, qui utilisent surtout ce qui est à la maison */
export function PlatsPlacard({ d, aujourdhui, repas, changerRepas, ouvrir, retour, fermer }: Props) {
  const quand = useMemo(() => quandMenus(aujourdhui, "placard"), [aujourdhui]);
  const libres = REPAS.filter((r) => !repasEntame(d, aujourdhui, r.id));
  const choisi = libres.find((r) => r.id === repas)?.id ?? repasAProposer(d, quand);
  const { reste, plats } = useMemo(() => (choisi ? platsAvecPlacard(d, quand, choisi) : { reste: 0, plats: [] }), [d, quand, choisi]);

  return (
    <Panneau titre="Plats pour aujourd’hui" retour={retour} fermer={fermer}>
      <AlerteAllergies profil={d.profil} />
      {choisi ? (
        <>
          <ChoixRapide nom="repas" legende="Pour quel repas" options={libres} valeur={choisi} changer={changerRepas} />
          <p className="text-base text-muted-foreground">
            {reste > 0 ? `Il te reste ${fmt(Math.round(reste))} kcal aujourd’hui.` : "Tu as atteint ton objectif de kcal du jour."}
            {d.menus.mode === "sans" && " Choisir un plat réactive les menus."}
          </p>
          <div aria-live="polite" className="flex flex-col gap-3">
            {plats.map((p) => <CartePlat key={p.r.id} plat={p} note={p.note} ouvrir={() => ouvrir(p, choisi)} />)}
            {!plats.length && (
              <p className="text-base">
                {reste <= 0
                  ? "Aucun plat ne rentre dans tes kcal restantes."
                  : "Aucune recette n’utilise surtout ces aliments, dans tes kcal restantes. Coche d’autres aliments ou choisis un autre repas."}
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="text-base">Tous tes repas du jour sont déjà notés. Reviens demain.</p>
      )}
    </Panneau>
  );
}
