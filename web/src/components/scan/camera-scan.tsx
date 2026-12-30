import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { demarrerScan, type PanneScan } from "@/scan/camera";

const PANNES: Record<PanneScan, string> = {
  refus: "Caméra refusée. Tu peux taper le code en dessous, ou autoriser la caméra dans les réglages de Safari.",
  camera: "La caméra ne s’ouvre pas. Tape le code en dessous.",
  lecteur: "Le lecteur ne s’est pas chargé, sans doute faute d’Internet. Tape le code en dessous.",
};

/** L'image de la caméra, lue en continu. Elle s'arrête quand on quitte l'appli ou l'écran. */
export function CameraScan({ surCode }: { surCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [etat, setEtat] = useState<"ouverture" | "pret" | PanneScan>("ouverture");
  const [essai, setEssai] = useState(0);
  const suite = useRef(surCode);
  useEffect(() => {
    suite.current = surCode;
  });

  useEffect(() => {
    let arreter: (() => void) | null = null;
    function suivre() {
      if (document.hidden) {
        arreter?.();
        arreter = null;
      } else if (!arreter && video.current) {
        setEtat("ouverture");
        arreter = demarrerScan(video.current, {
          surPret: () => setEtat("pret"),
          surCode: (code) => suite.current(code),
          surPanne: setEtat,
        });
      }
    }
    suivre();
    document.addEventListener("visibilitychange", suivre);
    return () => {
      document.removeEventListener("visibilitychange", suivre);
      arreter?.();
    };
  }, [essai]);

  const panne = etat !== "ouverture" && etat !== "pret";
  return (
    <div className="flex flex-col gap-bloc">
      <div className={panne ? "hidden" : "relative overflow-hidden rounded-carte bg-foreground"}>
        <video ref={video} playsInline muted aria-label="Image de la caméra" className="aspect-[4/3] w-full object-cover" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 inset-y-1/4 rounded-lg border-2 border-primary" />
      </div>
      <p role="status" className="text-base text-muted-foreground">
        {etat === "ouverture" ? "Ouverture de la caméra…" : etat === "pret" ? "Place le code-barres dans le cadre, bien éclairé. La lecture est automatique." : PANNES[etat]}
      </p>
      {panne && <Button variant="outline" onClick={() => setEssai(essai + 1)}>Réessayer la caméra</Button>}
    </div>
  );
}
