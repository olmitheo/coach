import { poserLigne, retirerLigne, trouverLigne } from "@/lib/calculs/journal";
import { jourMenu, lireCleCourse, poserCourse, poserJourMenu, sansCle } from "@/lib/calculs/ranger-menus";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Demande } from "@/lib/donnees/envoyer";
import type { Modification } from "@/lib/formes/modifications";
import { rangerSeances } from "@/lib/sport/ranger-sport";
import type { Entree } from "./base";

type TableMenus = "menus_jours" | "menus_recettes" | "menus_aliments" | "courses";
type TableHorsLigne = "pesees" | "lignes_repas" | "creatine_jours" | "plats" | "favoris" | "aliments_perso" | "seances_sport" | "seance_en_cours" | "semaines_sport" | "references_sport" | TableMenus;
type PartieHorsLigne = "creatine" | "recents" | "poidsUnites" | "styleMenus" | "coursesVues" | "tournois" | "bilanVu" | "derniereProposition";
/** Ce que l'on peut changer sans réseau : l'écran sait l'afficher avant l'envoi */
export type DemandeHorsLigne =
  | { [T in TableHorsLigne]: Extract<Demande, { table: T }> }[TableHorsLigne]
  | { [P in PartieHorsLigne]: Extract<Demande, { cle: P }> }[PartieHorsLigne]
  | { table: Exclude<TableHorsLigne, "creatine_jours" | "semaines_sport" | "references_sport" | TableMenus>; action: "supprimer"; cle: string; quand?: string };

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
    case "menus_jours": {
      const avant = jourMenu(d.menus, m.cle);
      if (m.action === "creer" && avant) return d; // la semaine d'un autre appareil est déjà là
      if (m.action === "ajuster" && (!avant || Date.parse(d.menusLe[m.cle]) >= Date.parse(m.quand))) return d;
      return { ...d, menus: poserJourMenu(d.menus, m.cle, m.valeur), menusLe: { ...d.menusLe, [m.cle]: m.quand } };
    }
    case "menus_recettes": {
      const { avis, mange } = d.menus;
      if ("avis" in m.valeur) return { ...d, menus: { ...d.menus, avis: m.valeur.avis ? { ...avis, [m.cle]: m.valeur.avis } : sansCle(avis, m.cle) } };
      return mange[m.cle] >= m.valeur.mange ? d : { ...d, menus: { ...d.menus, mange: { ...mange, [m.cle]: m.valeur.mange } } };
    }
    case "menus_aliments": {
      const { ajust, placard } = d.menus;
      if ("facteur" in m.valeur) return { ...d, menus: { ...d.menus, ajust: { ...ajust, [m.cle]: { f: m.valeur.facteur, date: m.valeur.jour } } } };
      const autres = placard.filter((id) => id !== m.cle);
      return { ...d, menus: { ...d.menus, placard: m.valeur.maison ? [...autres, m.cle] : autres } };
    }
    case "courses":
      return { ...d, menus: poserCourse(d.menus, m.cle, m.valeur.grammes) };
    case "seances_sport": {
      const autres = d.sport.seances.filter((s) => s.id !== m.cle);
      return { ...d, sport: { ...d.sport, seances: m.action === "supprimer" ? autres : rangerSeances([...autres, m.valeur]) } };
    }
    case "seance_en_cours": {
      const { enCours, seances } = d.sport;
      if (m.action === "supprimer") return enCours?.id === m.cle ? { ...d, sport: { ...d.sport, enCours: null } } : d;
      // Déjà notée, ou changée plus tard sur un autre appareil
      if (seances.some((s) => s.id === m.cle) || (enCours && Date.parse(enCours.le) >= Date.parse(m.quand))) return d;
      return { ...d, sport: { ...d.sport, enCours: { id: m.cle, le: m.quand, donnees: m.valeur } } };
    }
    case "semaines_sport": {
      const { plansSport, semainesLe } = d.sport;
      if (m.action === "creer" && plansSport[m.cle]) return d;
      if (m.action === "ajuster" && (!plansSport[m.cle] || Date.parse(semainesLe[m.cle]) >= Date.parse(m.quand))) return d;
      return { ...d, sport: { ...d.sport, plansSport: { ...plansSport, [m.cle]: m.valeur }, semainesLe: { ...semainesLe, [m.cle]: m.quand } } };
    }
    case "references_sport": {
      const { references } = d.sport;
      const avant = references.find((l) => l.cle === m.cle) ?? { cle: m.cle, saisie: null, saisie_le: null, seance: null, seance_le: null };
      const ligne = "saisie" in m.valeur ? { ...avant, saisie: m.valeur.saisie, saisie_le: m.quand } : { ...avant, seance: m.valeur.seance, seance_le: m.quand };
      return { ...d, sport: { ...d.sport, references: [...references.filter((l) => l.cle !== m.cle), ligne] } };
    }
    case "profils":
      if (m.cle === "tournois") return { ...d, sport: { ...d.sport, tournois: m.valeur } };
      if (m.cle === "styleMenus") return { ...d, menus: { ...d.menus, mode: m.valeur } };
      if (m.cle === "coursesVues") return { ...d, menus: { ...d.menus, coursesVues: m.valeur } };
      if (m.cle === "bilanVu") return { ...d, bilanVu: m.valeur };
      if (m.cle === "derniereProposition") return { ...d, derniereProposition: m.valeur };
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
    case "menus_jours": return jourMenu(d.menus, m.cle);
    case "menus_recettes": return "avis" in m.valeur ? d.menus.avis[m.cle] : d.menus.mange[m.cle];
    case "menus_aliments": return "facteur" in m.valeur ? d.menus.ajust[m.cle] : d.menus.placard.includes(m.cle);
    case "courses": {
      const [lundi, aliment] = lireCleCourse(m.cle);
      return d.menus.courses[lundi]?.[aliment];
    }
    case "seances_sport": return d.sport.seances.find((s) => s.id === m.cle);
    case "seance_en_cours": return d.sport.enCours?.id === m.cle ? d.sport.enCours.donnees : undefined;
    case "semaines_sport": return d.sport.plansSport[m.cle];
    case "references_sport": {
      const ligne = d.sport.references.find((l) => l.cle === m.cle);
      return ("saisie" in m.valeur ? ligne?.saisie : ligne?.seance) ?? null;
    }
    case "profils":
      if (m.cle === "tournois") return d.sport.tournois;
      if (m.cle === "styleMenus") return d.menus.mode;
      if (m.cle === "coursesVues") return d.menus.coursesVues;
      if (m.cle === "bilanVu") return d.bilanVu;
      if (m.cle === "derniereProposition") return d.derniereProposition;
      return m.cle === "creatine" ? d.creatine.suivie : m.cle === "recents" ? d.recents : m.cle === "poidsUnites" ? d.poidsUnites : undefined;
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

/** Un menu ou une semaine de sport préparés par l'appli, pas par l'utilisateur. Pas gardés : le compte en a d'autres, il faut le relire. */
export const automatique = (m: Modification) => m.table === "semaines_sport" || (m.table === "menus_jours" && m.action !== "poser");
/** Ni comptés, ni signalés s'ils se perdent : ce que l'appli note toute seule, ce qu'une séance apprend, et les aliments récents (un raccourci) */
export const discrete = (m: Modification) =>
  automatique(m) || (m.table === "seance_en_cours" && m.action === "supprimer") || (m.table === "references_sport" && "seance" in m.valeur) || (m.table === "menus_recettes" && "mange" in m.valeur) || (m.table === "profils" && (m.cle === "recents" || m.cle === "coursesVues" || m.cle === "bilanVu"));

/** La séance en cours est envoyée entière à chaque série : seule la dernière version sert */
export const remplacee = (avant: Modification, apres: DemandeHorsLigne) =>
  avant.table === "seance_en_cours" && apres.table === "seance_en_cours" && avant.action === "poser" && avant.cle === apres.cle;

/** Combien de choses différentes attendent : dix corrections de la même ligne comptent pour une */
export const nombreAEnvoyer = (file: Entree[], compte: string): number =>
  new Set(file.filter((e) => e.compte === compte && e.etat === "attente" && !discrete(e.modification)).map((e) => `${e.modification.table}|${e.modification.cle}`)).size;
