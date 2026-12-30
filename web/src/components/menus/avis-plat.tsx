import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = { avis: number; donner: (avis: 1 | -1) => void };
const CHOIX = [
  { valeur: 1, nom: "J’ai aimé", Dessin: ThumbsUp },
  { valeur: -1, nom: "Je n’ai pas aimé", Dessin: ThumbsDown },
] as const;

/** Une fois le plat mangé. Un plat pas aimé n'est plus choisi dans les menus. */
export function AvisPlat({ avis, donner }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <p className="text-base text-muted-foreground">Ce plat t’a plu ?</p>
        <div className="flex gap-2">
          {CHOIX.map(({ valeur, nom, Dessin }) => (
            <Button key={valeur} variant={avis === valeur ? "default" : "outline"} size="icon" aria-label={nom} aria-pressed={avis === valeur} onClick={() => donner(valeur)}>
              <Dessin aria-hidden="true" className="size-5" />
            </Button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="text-base text-muted-foreground empty:hidden">
        {avis === -1 ? "Il ne sera plus proposé. S’il est déjà prévu un autre jour, touche « Changer »." : ""}
      </p>
    </div>
  );
}
