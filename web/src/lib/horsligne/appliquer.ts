import { poserLigne, retirerLigne, trouverLigne } from "@/lib/calculs/journal";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Demande } from "@/lib/donnees/envoyer";
import type { Modification } from "@/lib/formes/modifications";
import type { Entree } from "./base";

/** Ce que l'on peut changer sans réseau : l'écran sait l'afficher avant l'envoi */
export type DemandeHorsLigne =
  | Extract<Demande, { table: "pesees" } | { table: "lignes_repas" } | { table: "creatine_jours" } | { cle: "creatine" }>
  | { table: "pesees" | "lignes_repas"; action: "supprimer"; cle: string };

function appliquerUne(donnees: DonneesProfil, m: Modification): DonneesProfil {
  if (m.table === "pesees") {
    const autres = donnees.pesees.filter((p) => p.date !== m.cle);
    if (m.action !== "supprimer") autres.push({ date: m.cle, kg: m.valeur.kg });
    return { ...donnees, pesees: autres.sort((a, b) => a.date.localeCompare(b.date)) };
  }
  if (m.table === "lignes_repas") {
    if (m.action === "supprimer") return { ...donnees, journal: retirerLigne(donnees.journal, m.cle) };
    if (m.action === "corriger" && !trouverLigne(donnees.journal, m.cle)) return donnees; // retirée depuis
    return { ...donnees, journal: poserLigne(donnees.journal, { id: m.cle, ...m.valeur }) };
  }
  if (m.table === "creatine_jours") {
    const autres = donnees.creatine.jours.filter((j) => j !== m.cle);
    if (m.action !== "supprimer" && m.valeur.prise) autres.push(m.cle);
    return { ...donnees, creatine: { ...donnees.creatine, jours: autres.sort() } };
  }
  if (m.table === "profils" && m.cle === "creatine") return { ...donnees, creatine: { ...donnees.creatine, suivie: m.valeur.suivie } };
  return donnees;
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

/** Le même texte quel que soit l'ordre des champs : la base et le téléphone ne les rangent pas pareil */
const enTexte = (x: unknown) =>
  JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/** Le compte contient bien cette modification, et pas celle d'un autre appareil */
export function estDedans(donnees: DonneesProfil, m: Modification): boolean {
  if (m.table === "lignes_repas" && m.action === "corriger" && !trouverLigne(donnees.journal, m.cle)) return false;
  return enTexte(appliquerUne(donnees, m)) === enTexte(donnees);
}

/** Combien de choses différentes attendent : dix corrections de la même ligne comptent pour une */
export const nombreAEnvoyer = (file: Entree[], compte: string): number =>
  new Set(file.filter((e) => e.compte === compte && e.etat === "attente").map((e) => `${e.modification.table}|${e.modification.cle}`)).size;
