import { Carte } from "@/components/carte";
import { LigneValeur } from "@/components/ligne-valeur";
import { Pli } from "@/components/pli";
import { ajouterJours, dateCourte, suiteDeJours } from "@/lib/calculs/dates";
import { fmt } from "@/lib/calculs/nombres";
import { couleurRecup, recuperationDu, sommeilDu, texteMinutes } from "@/lib/sport/whoop";
import type { LigneWhoop } from "@/lib/types";

/** La dernière nuit et la dernière récupération, puis les 7 derniers jours */
export function SommeilRecuperation({ lignes, aujourdhui }: { lignes: LigneWhoop[]; aujourdhui: string }) {
  const jours = suiteDeJours(ajouterJours(aujourdhui, -6), aujourdhui).reverse()
    .map((jour) => ({ jour, sommeil: sommeilDu(lignes, jour), recup: recuperationDu(lignes, jour) }))
    .filter((x) => x.sommeil || x.recup);
  const nom = (jour: string) => (jour === aujourdhui ? "Aujourd’hui" : dateCourte(jour));
  const [dernier] = jours;
  if (!dernier)
    return (
      <Carte titre="Sommeil et récupération">
        <p className="text-base text-muted-foreground">Pas encore de données Whoop cette semaine.</p>
      </Carte>
    );

  const { recup, sommeil } = dernier;
  const autres = [recup?.vfc && `VFC ${fmt(Math.round(recup.vfc))} ms`, recup?.fcRepos && `FC au repos ${fmt(recup.fcRepos)}`].filter(Boolean);
  return (
    <Carte titre={`Sommeil et récupération${dernier.jour === aujourdhui ? "" : `, ${dateCourte(dernier.jour)}`}`}>
      <dl className="grid grid-cols-2 gap-5">
        {recup && (
          <div className="flex flex-col-reverse justify-end">
            <dt className="text-base text-muted-foreground">Récupération {couleurRecup(recup.score)}</dt>
            <dd className="text-xl font-semibold">{fmt(recup.score)} %</dd>
          </div>
        )}
        {sommeil && (
          <div className="flex flex-col-reverse justify-end">
            <dt className="text-base text-muted-foreground">Sommeil</dt>
            <dd className="text-xl font-semibold">{texteMinutes(sommeil.minutes)}</dd>
          </div>
        )}
      </dl>
      {autres.length > 0 && <p className="text-base text-muted-foreground">{autres.join(" · ")}</p>}
      <Pli titre="Voir les 7 derniers jours" apercu="Sommeil et récupération">
        <dl>
          {jours.map((x) => (
            <LigneValeur key={x.jour} nom={nom(x.jour)} valeur={`${x.sommeil ? texteMinutes(x.sommeil.minutes) : "–"} · ${x.recup ? `${fmt(x.recup.score)} %` : "–"}`} />
          ))}
        </dl>
      </Pli>
    </Carte>
  );
}
