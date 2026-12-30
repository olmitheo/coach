import { Champ } from "@/components/champ";
import type { ExerciceACharger } from "@/lib/sport/saisies";

/** Les charges d'une séance de muscu déjà notée */
export function ChampsCharges({ exercices }: { exercices: ExerciceACharger[] }) {
  return (
    <>
      <p className="text-base text-muted-foreground">Les charges conseillées sont déjà remplies : corrige ce que tu as fait autrement, vide ce que tu n’as pas fait.</p>
      {exercices.map((e) => (
        <fieldset key={e.id}>
          <legend className="mb-2 text-base font-semibold">{e.nom}</legend>
          <div className="grid grid-cols-2 gap-3">
            <Champ nom={`kg-${e.id}`} libelle="Charge" unite="kg" inputMode="decimal" autoComplete="off" defaultValue={e.kg} />
            <Champ nom={`reps-${e.id}`} libelle="Répétitions" inputMode="numeric" autoComplete="off" defaultValue={e.reps} />
          </div>
        </fieldset>
      ))}
    </>
  );
}
