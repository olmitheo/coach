import { BarreAvancee } from "@/components/barre-avancee";

/** Un chiffre, sa barre et ce qu'il veut dire. valeur : null si Whoop n'a encore rien donné. */
export function MesureWhoop({ valeur, pourcent, libelle, detail }: { valeur: string | null; pourcent: number; libelle: string; detail: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-xl leading-tight font-semibold">{valeur ?? "–"}</p>
      <BarreAvancee pourcent={pourcent} libelle={libelle} />
      <p className="text-base text-muted-foreground">{detail}</p>
    </div>
  );
}
