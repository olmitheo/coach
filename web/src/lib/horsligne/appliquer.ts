import { poserLigne, retirerLigne, trouverLigne } from "@/lib/calculs/journal";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Demande } from "@/lib/donnees/envoyer";
import type { Modification } from "@/lib/formes/modifications";
import type { Entree } from "./base";

type TableHorsLigne = "pesees" | "lignes_repas" | "creatine_jours" | "plats" | "favoris" | "aliments_perso";
type PartieHorsLigne = "creatine" | "recents" | "poidsUnites";
/** Ce que l'on peut changer sans réseau : l'écran sait l'afficher avant l'envoi */
export type DemandeHorsLigne =
  | { [T in TableHorsLigne]: Extract<Demande, { table: T }> }[TableHorsLigne]
  | { [P in PartieHorsLigne]: Extract<Demande, { cle: P }> }[PartieHorsLigne]
  | { table: Exclude<TableHorsLigne, "creatine_jours">; action: "supprimer"; cle: string };

/** Remplace à sa place, ou ajoute devant */
function avec<T extends { id: string }>(liste: T[], x: T): T[] {
  return liste.some((y) => y.id === x.id) ? liste.map((y) => (y.id === x.id ? x : y)) : [x, ...liste];
}
const sans = <T extends { id: string }>(liste: T[], id: string) => liste.filter((x) => x.id !== id);

function appliquerUne(d: DonneesProfil, m: Modification): DonneesProfil {
  if (m.action === "corriger" && valeurDe(d, m) === undefined) return d; // supprimée depuis
  switch (m.table) {
    case "pesees": {
      const autres = d.pesees.filter((p) => p.date !== m.cle);
      if (m.action !== "supprimer") autres.push({ date: m.cle, kg: m.valeur.kg });
      return { ...d, pesees: autres.sort((a, b) => a.date.localeCompare(b.date)) };
    }
    case "lignes_repas":
      return { ...d, journal: m.action === "supprimer" ? retirerLigne(d.journal, m.cle) : poserLigne(d.journal, { id: m.cle, ...m.valeur }) };
    case "creatine_jours": {
      const autres = d.creatine.jours.filter((j) => j !== m.cle);
      if (m.action !== "supprimer" && m.valeur.prise) autres.push(m.cle);
      return { ...d, creatine: { ...d.creatine, jours: autres.sort() } };
    }
    case "plats":
      return { ...d, plats: m.action === "supprimer" ? sans(d.plats, m.cle) : avec(d.plats, { id: m.cle, nom: m.valeur.nom, lignes: m.valeur.lignes }) };
    case "favoris": {
      if (m.action !== "supprimer" && d.favoris.includes(m.cle)) return d;
      const autres = d.favoris.filter((id) => id !== m.cle);
      return { ...d, favoris: m.action === "supprimer" ? autres : [m.cle, ...autres] };
    }
    case "aliments_perso":
      return { ...d, perso: m.action === "supprimer" ? sans(d.perso, m.cle) : avec(d.perso, m.valeur) };
    case "profils":
      if (m.cle === "creatine") return { ...d, creatine: { ...d.creatine, suivie: m.valeur.suivie } };
      if (m.cle === "recents") return { ...d, recents: m.valeur };
      if (m.cle === "poidsUnites") return { ...d, poidsUnites: m.valeur };
      return d;
  }
}

/** Ce que le compte contient à l'endroit de cette modification. undefined : rien. */
function valeurDe(d: DonneesProfil, m: Modification): unknown {
  switch (m.table) {
    case "pesees": return d.pesees.find((p) => p.date === m.cle);
    case "lignes_repas": return trouverLigne(d.journal, m.cle);
    case "creatine_jours": return d.creatine.jours.includes(m.cle) || undefined;
    case "plats": return d.plats.find((p) => p.id === m.cle);
    case "favoris": return d.favoris.includes(m.cle) || undefined;
    case "aliments_perso": return d.perso.find((a) => a.id === m.cle);
    case "profils": return m.cle === "creatine" ? d.creatine.suivie : m.cle === "recents" ? d.recents : m.cle === "poidsUnites" ? d.poidsUnites : undefined;
  }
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
export const estDedans = (donnees: DonneesProfil, m: Modification): boolean =>
  !(m.action === "corriger" && valeurDe(donnees, m) === undefined)
  && enTexte(valeurDe(appliquerUne(donnees, m), m)) === enTexte(valeurDe(donnees, m));

/** Les aliments récents changent à chaque ajout et ne sont qu'un raccourci : ni comptés, ni signalés s'ils se perdent */
export const discrete = (m: Modification) => m.table === "profils" && m.cle === "recents";

/** Combien de choses différentes attendent : dix corrections de la même ligne comptent pour une */
export const nombreAEnvoyer = (file: Entree[], compte: string): number =>
  new Set(file.filter((e) => e.compte === compte && e.etat === "attente" && !discrete(e.modification)).map((e) => `${e.modification.table}|${e.modification.cle}`)).size;
