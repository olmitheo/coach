import type { LigneCalcul } from "@/lib/calculs/detail";

export function DetailCalcul({ lignes }: { lignes: LigneCalcul[] }) {
  return (
    <div className="flex flex-col gap-3 text-base">
      {lignes.map((ligne, i) => {
        if (ligne.genre === "rubrique") return <h3 key={i} className="font-semibold">{ligne.texte}</h3>;
        if (ligne.genre === "note") return <p key={i} className="text-base text-muted-foreground">{ligne.texte}</p>;
        return (
          <div key={i}>
            <p className="text-base text-muted-foreground">{ligne.titre}</p>
            <p>
              {ligne.calcul}
              {ligne.resultat && <> = <strong className="font-semibold">{ligne.resultat}</strong></>}
            </p>
          </div>
        );
      })}
    </div>
  );
}
