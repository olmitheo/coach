import { AlerteAllergies } from "@/components/menus/alerte-allergies";
import { JourPrevu } from "@/components/menus/jour-prevu";
import { StyleMenus } from "@/components/menus/style-menus";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Panneau } from "@/components/panneau";
import { Pli } from "@/components/pli";
import type { EtatFormulaire } from "@/lib/compte";
import { MODES_MENUS } from "@/lib/menus/base";
import type { DonneesMenus, ModeMenus } from "@/lib/types";

type Props = {
  d: DonneesMenus;
  aujourdhui: string;
  voirJour: (jour: string) => void;
  changerStyle: (mode: ModeMenus) => void;
  attente: boolean;
  message: EtatFormulaire;
  fermer: () => void;
};

export function MaSemaine({ d, aujourdhui, voirJour, changerStyle, attente, message, fermer }: Props) {
  const { menus } = d;
  const actifs = menus.mode !== "sans";
  const jours = actifs ? Object.values(menus.semaines).flatMap((s) => Object.keys(s)).filter((j) => j >= aujourdhui).sort() : [];
  const style = (
    <>
      <StyleMenus mode={menus.mode} attente={attente} changer={changerStyle} />
      <MessageFormulaire {...message} />
    </>
  );
  return (
    <Panneau titre={actifs ? "Ma semaine" : "Menus"} fermer={fermer}>
      <AlerteAllergies profil={d.profil} />
      {actifs ? (
        <>
          <Pli titre="Style des menus" apercu={MODES_MENUS[menus.mode].nom}>{style}</Pli>
          <div className="flex flex-col gap-3">
            {jours.map((j) => <JourPrevu key={j} menus={menus} jour={j} aujourdhui={aujourdhui} ouvrir={() => voirJour(j)} />)}
          </div>
        </>
      ) : (
        <>
          <p className="text-base text-muted-foreground">Choisis un style : l’appli prévoit tes repas de la semaine, selon ton objectif.</p>
          {style}
        </>
      )}
    </Panneau>
  );
}
