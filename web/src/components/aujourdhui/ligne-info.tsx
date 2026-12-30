import { Info } from "@/components/info";
import type { InfoParcours } from "@/lib/calculs/textes-rappels";

export function LigneInfo({ info }: { info: InfoParcours }) {
  return (
    <div className="flex items-center justify-between gap-2 px-carte">
      <p className="text-base text-muted-foreground">{info.titre}</p>
      <Info titre={info.nom} textes={[info.explication]} />
    </div>
  );
}
