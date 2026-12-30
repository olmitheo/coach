import type { ReactNode } from "react";
import { Info } from "@/components/info";
import { ExplicationTest } from "@/components/sport/explication-test";
import { libelleJour } from "@/lib/calculs/journal";
import { type Adaptation } from "@/lib/sport/adaptation";
import { alerteDouleur, allureAffichee, pourquoiSeance, resumeSeance } from "@/lib/sport/affichage";
import { referenceSport } from "@/lib/sport/references";
import type { DonneesSport, SeancePrevue } from "@/lib/types";

type Props = { d: DonneesSport; adapt: Adaptation; seance: SeancePrevue | undefined; jour: string; aujourdhui: string; /** Les boutons pour la noter */ children?: ReactNode };

/** La séance du jour choisi : son nom, sa durée, son allure, sa consigne */
export function CarteSeance({ d, adapt, seance: s, jour, aujourdhui, children }: Props) {
  const resume = s && resumeSeance(s);
  const pourquoi = s ? pourquoiSeance(s) : [];
  const alerte = s && alerteDouleur(d, s, jour);
  return (
    <section aria-label="Séance du jour" className="flex flex-col gap-bloc rounded-carte bg-card p-carte shadow-carte">
      <div>
        <p className="text-base text-muted-foreground">{libelleJour(jour, aujourdhui)}</p>
        <div className="flex items-center justify-between gap-2">
          <h2 aria-live="polite" className="min-w-0 text-xl leading-tight font-semibold">{s?.titre ?? "Pas de séance prévue"}</h2>
          {pourquoi.length > 0 && <Info titre="Pourquoi cette séance ?" textes={pourquoi} />}
        </div>
        {resume && <p className="mt-1 text-base text-muted-foreground">{resume}</p>}
      </div>
      {alerte && <p className="text-base font-medium">{alerte}</p>}
      {s && allureAffichee(s, referenceSport(d, adapt)).map((t) => (
        <p key={t.avant} className="text-base">
          {t.avant}{t.allure && <strong className="font-semibold">{t.allure}</strong>}{t.apres}
        </p>
      ))}
      {s?.description && <p className="text-base">{s.description}</p>}
      {children}
      {s?.type === "test" && <ExplicationTest d={d} seance={s} />}
    </section>
  );
}
