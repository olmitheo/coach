import { BarreAvancee } from "@/components/barre-avancee";
import { Carte } from "@/components/carte";
import { Pli } from "@/components/pli";
import { CheminObjectif, type Rebours } from "@/components/suivi/chemin-objectif";
import { dateCourte } from "@/lib/calculs/dates";
import { enMaintienPrevu } from "@/lib/calculs/etapes";
import { fmt } from "@/lib/calculs/nombres";
import { chiffresPalier, semaineDePhase } from "@/lib/calculs/parcours";
import type { Parcours, Pesee, Profil } from "@/lib/types";

type Props = { profil: Profil & { parcours: Parcours }; pesees: Pesee[]; aujourdhui: string; rebours: Rebours | null };

export function CartePalier({ profil, pesees, aujourdhui, rebours: c }: Props) {
  const pc = profil.parcours;
  const { numero, cible, reste, pourcent } = chiffresPalier(profil, pesees, aujourdhui);
  return (
    <Carte titre={`Palier ${numero} sur ${pc.paliers.length}`}>
      <p className="text-xl font-semibold">Prochain palier : {fmt(cible, 1)} kg</p>
      <div className="flex flex-col gap-2 text-base text-muted-foreground">
        <BarreAvancee pourcent={pourcent} libelle="du palier" />
        <p className="flex flex-wrap justify-between gap-x-4">
          <span>Encore {fmt(reste, 1)} kg</span>
          <span>
            {enMaintienPrevu(profil, aujourdhui) && pc.maintien
              ? `Maintien jusqu’au ${dateCourte(pc.maintien.fin)}`
              : `Phase ${pc.phase.numero}, semaine ${semaineDePhase(pc, aujourdhui)} sur ${pc.phase.semaines}`}
          </span>
        </p>
      </div>
      {c && !c.atteint && (
        <div className="border-t pt-2">
          <Pli titre={`Objectif final : ${fmt(profil.poidsVise ?? 0, 1)} kg`} apercu={`Encore ${fmt(c.reste, 1)} kg`}>
            <CheminObjectif rebours={c} />
          </Pli>
        </div>
      )}
    </Carte>
  );
}
