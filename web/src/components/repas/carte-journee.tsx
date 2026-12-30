import { BarreAvancee } from "@/components/barre-avancee";
import { Carte, type LienCarte } from "@/components/carte";
import type { Plan } from "@/lib/calculs/calories";
import { fmt } from "@/lib/calculs/nombres";
import type { Nutriments } from "@/lib/calculs/repas";

const pourcent = (valeur: number, objectif: number) => (objectif ? Math.round((valeur / objectif) * 100) : 0);

/** Ce qu'il reste à manger aujourd'hui, et les trois macros */
export function CarteJournee({ plan, mange, lien }: { plan: Plan; mange: Nutriments; lien?: LienCarte }) {
  const kcal = Math.round(mange.kcal);
  const reste = plan.cible - kcal;
  const macros = [
    ["Protéines", Math.round(mange.p), plan.proteines],
    ["Glucides", Math.round(mange.g), plan.glucides],
    ["Lipides", Math.round(mange.l), plan.lipides],
  ] as const;
  return (
    <Carte titre={`Calories${plan.modeCalories === "normal" ? "" : " · au maintien"}`} lien={lien}>
      <p className="text-4xl leading-none font-semibold tracking-tight">
        {fmt(Math.abs(reste))}{" "}
        <span className="text-base font-normal tracking-normal text-muted-foreground">{reste >= 0 ? "kcal restantes" : "kcal en trop"}</span>
      </p>
      <div className="flex flex-col gap-2">
        <BarreAvancee pourcent={pourcent(kcal, plan.cible)} libelle="de l’objectif de calories" depasse={reste < 0} />
        <p className="text-base text-muted-foreground">{fmt(kcal)} / {fmt(plan.cible)} kcal</p>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {macros.map(([nom, valeur, objectif]) => (
          <div key={nom} className="flex min-w-0 flex-col gap-1">
            <dt className="text-base text-muted-foreground">{nom}</dt>
            <dd className="flex flex-col gap-2 text-base">
              <span>
                <span className={`font-semibold ${valeur > objectif ? "text-depasse-texte" : ""}`}>{fmt(valeur)}</span>
                <span className="text-muted-foreground"> / {objectif} g</span>
              </span>
              <BarreAvancee pourcent={pourcent(valeur, objectif)} libelle={`de l’objectif de ${nom.toLowerCase()}`} depasse={valeur > objectif} />
            </dd>
          </div>
        ))}
      </dl>
    </Carte>
  );
}
