import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Demande } from "@/lib/donnees/envoyer";
import type { Modification } from "@/lib/formes/modifications";
import type { Entree } from "./base";

/** Ce que l'on peut changer sans réseau : l'écran sait l'afficher avant l'envoi */
export type DemandeHorsLigne = Extract<Demande, { table: "pesees" }> | { table: "pesees"; action: "supprimer"; cle: string };

function appliquerUne(donnees: DonneesProfil, m: Modification): DonneesProfil {
  if (m.table !== "pesees") return donnees;
  const autres = donnees.pesees.filter((p) => p.date !== m.cle);
  if (m.action !== "supprimer") autres.push({ date: m.cle, kg: m.valeur.kg });
  return { ...donnees, pesees: autres.sort((a, b) => a.date.localeCompare(b.date)) };
}

/** Le compte tel que l'écran doit le montrer : la dernière lecture, plus ce qui a été changé depuis sur ce téléphone */
export function appliquer(donnees: DonneesProfil, file: Entree[]): DonneesProfil {
  return file
    .filter((e) => e.compte === donnees.compte && (e.etat === "attente" || (confirmee(e) && !dejaLue(e, donnees.lueLe))))
    .reduce((d, e) => appliquerUne(d, e.modification), donnees);
}

const confirmee = (e: Entree) => e.etat === "faite" || e.etat === "douteuse";
/** Cette lecture du compte a été faite après la confirmation */
export const dejaLue = (e: Entree, lueLe: string) => confirmee(e) && !!e.le && e.le <= lueLe;

/** Le compte contient bien cette modification, et pas celle d'un autre appareil */
export const estDedans = (donnees: DonneesProfil, m: Modification) =>
  JSON.stringify(appliquerUne(donnees, m).pesees) === JSON.stringify(donnees.pesees);
