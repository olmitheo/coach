import { Button } from "@/components/ui/button";
import { dateLongue } from "@/lib/calculs/dates";
import { JOURS_DOULEUR } from "@/lib/sport/douleurs";
import type { SeanceNotee } from "@/lib/sport/noter";
import { conseilDouleur } from "@/lib/sport/texte-reel";

/** Ce qu'une séance notée change : un record, la suite de la semaine, une douleur */
export function ResultatSeance({ resultat: { seance, changements }, fermer }: { resultat: SeanceNotee; fermer: () => void }) {
  return (
    <>
      {seance.records && (
        <ul className="flex flex-col gap-2">
          {seance.records.map((r) => <li key={r} className="text-lg font-semibold">{r}</li>)}
        </ul>
      )}
      {changements.length > 0 && (
        <ul className="flex flex-col gap-bloc">
          {changements.map((c) => (
            <li key={c.date} className="text-base">
              <span className="block text-muted-foreground">{dateLongue(c.date)}</span>
              <span className="block font-medium">{c.apres}</span>
              <span className="block text-muted-foreground">Au lieu de : {c.avant}</span>
            </li>
          ))}
        </ul>
      )}
      {!changements.length && seance.statut !== "fait" && <p className="text-base">La suite de ta semaine reste la même : elle convient toujours après cette séance.</p>}
      {seance.douleur && (
        <div className="flex flex-col gap-2 text-base">
          <h3 className="font-semibold">{conseilDouleur(seance.douleur.zone)}</h3>
          <p>Les charges n’augmenteront pas, et les exercices qui sollicitent cette zone sont retirés pendant {JOURS_DOULEUR} jours.</p>
          <p>Ne t’entraîne pas sur une douleur. Si elle dure plus de quelques jours, consulte un médecin ou un kiné.</p>
        </div>
      )}
      <Button onClick={fermer}>Fermer</Button>
    </>
  );
}
