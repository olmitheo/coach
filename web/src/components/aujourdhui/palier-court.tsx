import { BarreAvancee } from "@/components/barre-avancee";
import { Carte, type LienCarte } from "@/components/carte";
import { fmt } from "@/lib/calculs/nombres";
import { chiffresPalier } from "@/lib/calculs/parcours";
import type { Parcours, Pesee, Profil } from "@/lib/types";

type Props = { profil: Profil & { parcours: Parcours }; pesees: Pesee[]; aujourdhui: string; lien: LienCarte };

export function PalierCourt({ profil, pesees, aujourdhui, lien }: Props) {
  const c = chiffresPalier(profil, pesees, aujourdhui);
  const perdu = Math.round(c.perdu * 10) / 10;
  return (
    <Carte titre={`Palier ${c.numero} sur ${profil.parcours.paliers.length}`} lien={lien}>
      <p className="text-base">
        <strong className="font-semibold">{fmt(perdu, perdu ? 1 : 0)} kg perdu{perdu > 1 ? "s" : ""}</strong> · encore {fmt(c.reste, 1)} kg
      </p>
      <BarreAvancee pourcent={c.pourcent} libelle="du palier" />
    </Carte>
  );
}
