import { Carte, type LienCarte } from "@/components/carte";
import { MessageFormulaire } from "@/components/message-formulaire";
import { VersionSeance } from "@/components/sport/version-seance";
import { BoutonSeance } from "@/components/sport/noter/bouton-seance";
import type { Deroule } from "@/lib/donnees/use-seance";
import { resumeSeance } from "@/lib/sport/affichage";
import { seanceRealisee } from "@/lib/sport/bases";

/** La séance prévue aujourd'hui et son bouton. Le détail et les autres réponses sont dans Sport. */
export function SeanceDuJour({ deroule, lien }: { deroule: Deroule; lien: LienCarte }) {
  const { seance: s, notees, aNoter } = deroule;
  if (!s) return null;
  const repos = s.type === "repos";
  const faite = notees.some((x) => x.statut !== "ajoutee" && seanceRealisee(x));
  const detail = repos ? (notees.length ? "Séance en plus notée" : "") : aNoter ? resumeSeance(s) : faite ? "Séance notée" : "Pas faite, semaine réorganisée";
  return (
    <Carte titre="Séance du jour" lien={lien}>
      <div>
        <p className="text-xl leading-tight font-semibold">{repos ? (s.pause ? "Pause" : "Repos") : s.titre}</p>
        {detail && <p className="mt-1 text-base text-muted-foreground">{detail}</p>}
      </div>
      {aNoter && <div className="relative z-10 flex flex-col"><BoutonSeance prevu={s} deroule={deroule} /></div>}
      <VersionSeance deroule={deroule} />
      {!deroule.etape && <MessageFormulaire erreur={deroule.erreur} />}
    </Carte>
  );
}
