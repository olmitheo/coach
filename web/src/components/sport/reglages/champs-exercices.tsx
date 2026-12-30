import { Pli } from "@/components/pli";
import { CaseChoix } from "@/components/sport/reglages/case-choix";
import { CATEGORIES_EXERCICES, EXERCICES_LISTE } from "@/lib/sport/exercices";

/** Les exercices bloqués, rangés par famille */
export function ChampsExercices({ exclus }: { exclus: string[] }) {
  return (
    <>
      <p className="text-base text-muted-foreground">Coche ceux que tu ne veux pas ou ne peux pas faire. Ils ne te seront jamais proposés : l’appli les remplace par un exercice proche.</p>
      <div className="flex flex-col gap-bloc">
        {Object.entries(CATEGORIES_EXERCICES).map(([cat, nom]) => {
          const liste = EXERCICES_LISTE.filter((e) => e.cat === cat);
          const n = liste.filter((e) => exclus.includes(e.id)).length;
          return (
            <section key={cat} className="rounded-carte bg-card px-carte py-3 shadow-carte">
              <Pli titre={nom} apercu={n ? `${n} bloqué${n > 1 ? "s" : ""}` : "Aucun bloqué"}>
                <div>{liste.map((e) => <CaseChoix key={e.id} nom="exclus" valeur={e.id} libelle={e.nom} coche={exclus.includes(e.id)} />)}</div>
              </Pli>
            </section>
          );
        })}
      </div>
    </>
  );
}
