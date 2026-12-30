import { Carte } from "@/components/carte";
import { Info } from "@/components/info";
import { Button } from "@/components/ui/button";
import { ajouterJours, dateCourte } from "@/lib/calculs/dates";
import { type DouleurActive, JOURS_DOULEUR, ZONES_DOULEUR } from "@/lib/sport/douleurs";

/** Une douleur notée qui compte encore */
export function CarteDouleur({ douleur: x, passee }: { douleur: DouleurActive; passee: () => void }) {
  return (
    <Carte titre={`Douleur ${ZONES_DOULEUR[x.zone]?.texte ?? ""}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base">Ne t’entraîne pas sur une douleur. Si elle dure plus de quelques jours, consulte un médecin ou un kiné.</p>
        <Info titre="Douleur notée" textes={[`Notée le ${dateCourte(x.date)} : les exercices qui sollicitent cette zone sont retirés jusqu’au ${dateCourte(ajouterJours(x.date, JOURS_DOULEUR))}, et les charges n’augmentent pas.`]} />
      </div>
      <Button variant="outline" onClick={passee}>La douleur est passée</Button>
    </Carte>
  );
}
