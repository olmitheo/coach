import { ChoixListe } from "@/components/choix-liste";
import { NIVEAUX_SPORT } from "@/lib/sport/preferences";
import type { ReglagesSport } from "@/lib/types";

export function ChampsNiveaux({ reglages: r }: { reglages: ReglagesSport }) {
  return (
    <>
      <ChoixListe nom="niveauMuscu" legende="En muscu" options={NIVEAUX_SPORT} valeur={r.niveauMuscu} />
      <ChoixListe nom="niveauCourse" legende="En course" options={NIVEAUX_SPORT} valeur={r.niveauCourse} />
    </>
  );
}
