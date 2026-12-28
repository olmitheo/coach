import { Carte } from "@/components/carte";
import { CartePalier } from "@/components/suivi/carte-palier";
import { CheminObjectif } from "@/components/suivi/chemin-objectif";
import { compteARebours } from "@/lib/calculs/bilan";
import { enPause, parcoursActif } from "@/lib/calculs/etapes";
import { fmt } from "@/lib/calculs/nombres";
import type { Pesee, Profil } from "@/lib/types";

type Props = { profil: Profil; pesees: Pesee[]; aujourdhui: string };

/** Le palier en cours, ou le compte à rebours quand il n'y a pas de palier (prise de masse, pause) */
export function AvanceeObjectif({ profil, pesees, aujourdhui }: Props) {
  const c = compteARebours({ profil, pesees, journal: {}, aliments: [] }, aujourdhui);
  if (parcoursActif(profil) && !profil.parcours.atteint && !enPause(profil, aujourdhui))
    return <CartePalier profil={profil} pesees={pesees} aujourdhui={aujourdhui} rebours={c} />;
  if (!c) return null;
  const vise = fmt(profil.poidsVise ?? 0, 1);
  if (c.atteint)
    return (
      <Carte titre="Objectif atteint">
        <p className="text-base">
          Ton poids moyen est à {fmt(c.actuel, 1)} kg, pour un objectif de {vise} kg. Tu peux choisir un nouvel objectif ou passer en maintien dans le Profil, avec « Modifier mes réponses ».
        </p>
      </Carte>
    );
  return (
    <Carte titre={`Objectif ${vise} kg`}>
      <p className="text-xl font-semibold">Encore {fmt(c.reste, 1)} kg</p>
      <CheminObjectif rebours={c} />
    </Carte>
  );
}
