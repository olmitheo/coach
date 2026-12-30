import type { Plan } from "@/lib/calculs/calories";
import { fmt } from "@/lib/calculs/nombres";

/** L'objectif du jour en grand, et les trois macros */
export function ChiffresPlan({ plan }: { plan: Plan }) {
  const macros = [
    ["Protéines", plan.proteines],
    ["Glucides", plan.glucides],
    ["Lipides", plan.lipides],
  ] as const;
  return (
    <>
      <p className="text-4xl leading-none font-semibold tracking-tight">
        {fmt(plan.cible)} <span className="text-base font-normal text-muted-foreground">kcal</span>
      </p>
      <dl className="grid grid-cols-3 gap-2">
        {macros.map(([nom, grammes]) => (
          <div key={nom}>
            <dt className="text-base text-muted-foreground">{nom}</dt>
            <dd className="font-semibold">{grammes} g</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
