import { ChoixSegments } from "@/components/choix-segments";

const NOMBRES = { 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7" };

export function ChampsSeances({ seances }: { seances: number }) {
  return (
    <>
      <ChoixSegments nom="seances" legende="Combien de séances par semaine ?" options={NOMBRES} valeur={String(seances)} />
      <p className="text-base text-muted-foreground">
        Les tournois de padel comptent comme des séances. Les jours de récupération deviennent des séances légères pour garder ce nombre.
      </p>
    </>
  );
}
