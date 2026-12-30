import { Check } from "lucide-react";
import { lireKg, lireReps } from "@/lib/sport/seance-en-cours";
import type { SerieFaite } from "@/lib/types";

type Props = {
  /** « 1 », ou le nom de l'exercice dans un circuit */
  libelle: string;
  /** Lu à voix haute : « Squat barre, série 1 » */
  nom: string;
  serie: SerieFaite; avecKg: boolean; reps?: string;
  changer: (change: Partial<SerieFaite>) => void;
};
const CHAMP = "h-14 w-full min-w-0 rounded-lg border border-input bg-background text-lg font-medium outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const UNITE = "pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-base text-muted-foreground";
const enTexte = (v: SerieFaite["kg"] | SerieFaite["reps"]) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

/** Une série : sa charge, ses répétitions, et une grande case à cocher, facile à toucher d'une main */
export function LigneSerie({ libelle, nom, serie, avecKg, reps, changer }: Props) {
  const enNombre = typeof serie.reps !== "string";
  return (
    <li className="flex items-center gap-2">
      <span className={avecKg || libelle.length < 3 ? "w-5 shrink-0 text-base text-muted-foreground" : "min-w-0 flex-1 text-base font-medium"}>{libelle}</span>
      {avecKg && (
        <span className="relative min-w-0 flex-1">
          <input className={`${CHAMP} pr-9 pl-3`} inputMode="decimal" autoComplete="off" defaultValue={enTexte(serie.kg)} aria-label={`${nom} : charge en kg`} onChange={(e) => changer({ kg: lireKg(e.target.value) })} />
          <span className={UNITE}>kg</span>
        </span>
      )}
      <span className={`relative min-w-0 ${avecKg || libelle.length < 3 ? "flex-1" : "w-28 shrink-0"}`}>
        <input className={`${CHAMP} pl-3 ${enNombre ? "pr-11" : "pr-3"}`} inputMode={enNombre ? "numeric" : "text"} autoComplete="off" defaultValue={enTexte(serie.reps)} aria-label={`${nom} : répétitions`} onChange={(e) => changer({ reps: lireReps(e.target.value, reps) })} />
        {enNombre && <span className={UNITE}>rép.</span>}
      </span>
      <button
        type="button" aria-pressed={!!serie.fait} aria-label={`${nom} : faite`} onClick={() => changer({ fait: !serie.fait })}
        className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg border border-input bg-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      >
        {serie.fait && <Check aria-hidden="true" strokeWidth={3} className="size-7" />}
      </button>
    </li>
  );
}
