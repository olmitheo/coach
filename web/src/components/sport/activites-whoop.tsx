import { fmt } from "@/lib/calculs/nombres";
import { nomSportWhoop } from "@/lib/sport/whoop";
import type { Seance } from "@/lib/types";

/** Une marche ou une petite activité vue par Whoop : une simple ligne, elle ne change pas la semaine */
export function ActivitesWhoop({ activites }: { activites: Seance[] }) {
  if (!activites.length) return null;
  return (
    <div className="text-base text-muted-foreground">
      <p>Activité{activites.length > 1 ? "s" : ""} du jour, avec Whoop :</p>
      <ul>
        {activites.map((s) => (
          <li key={s.id}>{[nomSportWhoop(s.whoop?.sport), s.duree && `${s.duree} min`, s.whoop?.kcal && `${fmt(s.whoop.kcal)} kcal`].filter(Boolean).join(" · ")}</li>
        ))}
      </ul>
    </div>
  );
}
