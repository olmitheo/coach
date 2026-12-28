import { useState, type FormEvent } from "react";
import { Champ } from "@/components/champ";
import { ChoixSegments } from "@/components/choix-segments";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Pli } from "@/components/pli";
import { Button } from "@/components/ui/button";
import { dateCourte } from "@/lib/calculs/dates";
import { enPause, enReprise } from "@/lib/calculs/etapes";
import { commencerPause, MOTIFS_PAUSE, reprendreMaintenant } from "@/lib/calculs/parcours";
import { finirPausePassee } from "@/lib/calculs/reglages-profil";
import { useChangerProfil } from "@/lib/donnees/use-changer-profil";
import type { Profil } from "@/lib/types";

export function ModePause({ compte, profil, aujourdhui }: { compte: string; profil: Profil; aujourdhui: string }) {
  const { attente, message, changer, effacerMessage } = useChangerProfil(compte);
  const [erreur, setErreur] = useState<string>();
  const p = finirPausePassee(profil, aujourdhui);
  const pause = enPause(p, aujourdhui) ? p.pause : null;
  const reprise = enReprise(p, aujourdhui) ? p.reprise : null;

  function commencer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const champs = new FormData(evenement.currentTarget);
    const fin = String(champs.get("fin") ?? "");
    if (fin && fin < aujourdhui) {
      effacerMessage();
      setErreur("La date de fin doit être aujourd’hui ou plus tard.");
      return;
    }
    setErreur(undefined);
    const motif = String(champs.get("motif") ?? "autre");
    void changer((x) => commencerPause(finirPausePassee(x, aujourdhui), motif, fin || null, aujourdhui).profil, "Pause commencée. Tes calories passent au maintien.");
  }

  return (
    <section className="rounded-lg bg-card px-4 py-1.5">
      <Pli
        titre="Mode pause"
        apercu={pause
          ? `En pause${pause.fin ? ` jusqu’au ${dateCourte(pause.fin)}` : ""}`
          : reprise ? `Semaine de reprise jusqu’au ${dateCourte(reprise.fin)}` : "Programme en cours"}
      >
        <div className="flex flex-col gap-4 pb-2.5">
          {pause ? (
            <>
              <p className="text-[15px]">
                En pause ({MOTIFS_PAUSE[pause.motif ?? ""] ?? "Pause"}) depuis le {dateCourte(pause.debut)}
                {pause.fin && `, jusqu’au ${dateCourte(pause.fin)} inclus`}.
              </p>
              <Button
                variant="outline"
                disabled={attente}
                onClick={() => changer((x) => reprendreMaintenant(finirPausePassee(x, aujourdhui), aujourdhui).profil, "C’est reparti, avec une semaine de reprise.")}
              >
                Reprendre maintenant
              </Button>
            </>
          ) : (
            <form noValidate onSubmit={commencer} className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Vacances, maladie, examens : tes calories passent au maintien (tu manges à ta dépense). Au retour, une semaine de reprise plus légère.
              </p>
              <ChoixSegments nom="motif" legende="Pourquoi ?" options={MOTIFS_PAUSE} valeur="vacances" />
              <Champ nom="fin" libelle="Dernier jour de pause" facultatif type="date" min={aujourdhui} aide="Sans date, la pause dure jusqu’à ce que tu appuies sur « Reprendre maintenant »." />
              <Button type="submit" variant="outline" disabled={attente}>
                Mettre en pause
              </Button>
            </form>
          )}
          <MessageFormulaire {...(erreur ? { erreur } : message)} />
        </div>
      </Pli>
    </section>
  );
}
