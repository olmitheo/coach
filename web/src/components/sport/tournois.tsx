import { Pli } from "@/components/pli";
import { MessageFormulaire } from "@/components/message-formulaire";
import { dateLongue, joursDeLaSemaine } from "@/lib/calculs/dates";
import { JOURS } from "@/lib/calculs/reglages";
import { useEnregistrer } from "@/lib/donnees/use-enregistrer";
import { demandeTournoi } from "@/lib/sport/demandes";

type Props = { compte: string; tournois: string[]; lundi: string; aujourdhui: string };

/** Les jours de tournoi de padel : le reste de la semaine se réorganise autour */
export function Tournois({ compte, tournois, lundi, aujourdhui }: Props) {
  const { message, enregistrer } = useEnregistrer(compte);
  const jours = joursDeLaSemaine(lundi);
  const joues = jours.filter((j) => tournois.includes(j));
  return (
    <section className="rounded-carte bg-card px-carte py-3 shadow-carte">
      <Pli titre="Tournois de padel" apercu={joues.map(dateLongue).join(", ") || "Aucun cette semaine"}>
        <fieldset className="flex flex-col gap-3 pb-2">
          <legend className="sr-only">Jours de tournoi de padel</legend>
          <p className="text-base text-muted-foreground">Touche les jours où tu joues : le reste de la semaine se réorganise autour.</p>
          <div className="grid grid-cols-7 gap-1.5">
            {jours.map((j, i) => (
              <label
                key={j}
                className="flex h-12 cursor-pointer items-center justify-center rounded-lg border bg-background font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-disabled:cursor-default has-disabled:opacity-50"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={tournois.includes(j)}
                  disabled={j < aujourdhui}
                  onChange={(e) => void enregistrer([demandeTournoi(tournois, j, e.target.checked)], "")}
                />
                <span aria-hidden="true">{JOURS[i].court}</span>
                <span className="sr-only">{dateLongue(j)}</span>
              </label>
            ))}
          </div>
          <MessageFormulaire {...message} />
        </fieldset>
      </Pli>
    </section>
  );
}
