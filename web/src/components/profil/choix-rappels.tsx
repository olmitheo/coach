import { JoursPesee } from "@/components/profil/jours-pesee";
import { LigneRappel } from "@/components/profil/ligne-rappel";
import { Button } from "@/components/ui/button";
import { RAPPELS, type ReglagesRappels } from "@/lib/notifications/reglages";

type Props = { reglages: ReglagesRappels; attente: boolean; enregistrer: (champs: FormData) => void };

export function ChoixRappels({ reglages, attente, enregistrer }: Props) {
  return (
    <form
      noValidate className="flex flex-col gap-bloc"
      onSubmit={(e) => {
        e.preventDefault();
        enregistrer(new FormData(e.currentTarget));
      }}
    >
      <ul>
        {RAPPELS.map((r) => (
          <LigneRappel key={r.id} rappel={r} reglage={reglages.rappels[r.id]}>
            {r.id === "pesee" && <JoursPesee choisis={reglages.joursPesee} />}
          </LigneRappel>
        ))}
      </ul>
      <Button type="submit" disabled={attente}>{attente ? "Un instant…" : "Enregistrer mes rappels"}</Button>
    </form>
  );
}
