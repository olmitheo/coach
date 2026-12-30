import { ChoixRapide } from "@/components/menus/choix-rapide";

export type Temps = "vite" | "cuisiner";
const TEMPS: { id: Temps; nom: string }[] = [{ id: "vite", nom: "Vite fait" }, { id: "cuisiner", nom: "Envie de cuisiner" }];

export function ChoixTemps({ valeur, changer }: { valeur: Temps; changer: (temps: Temps) => void }) {
  return <ChoixRapide nom="temps" legende="Temps de cuisine" options={TEMPS} valeur={valeur} changer={changer} />;
}
