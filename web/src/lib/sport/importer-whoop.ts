import { lundiDe } from "@/lib/calculs/dates";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { EtatWhoop, LigneWhoop, Profil, Seance } from "@/lib/types";
import { demandesRejouees } from "./apprises";
import { demandesSemaines, majSemaines } from "./demandes";
import { enTexte } from "./empreinte";
import { donneesSport, type SportCompte } from "./ranger-sport";
import { appliquerWhoop } from "./whoop";

// Les séances enregistrées par Whoop deviennent des séances du compte.

/** L'identifiant vient de celui de Whoop : deux appareils qui importent la même séance n'en créent qu'une */
export const ID_WHOOP = "whoop-";

type Compte = {
  profil: Profil;
  sport: SportCompte;
  whoop: LigneWhoop[];
  whoopEtat: EtatWhoop | null;
  depart: { date: string; le: string | null } | null;
};

const instant = (texte: string | null | undefined) => Date.parse(texte ?? "") || 0;
const enIso = (ms: number) => new Date(ms).toISOString();
/** La fin de la séance. Sans elle : midi, ce jour-là. */
const finDe = (l: LigneWhoop) => instant(l.donnees.fin) || instant(`${l.jour}T12:00:00Z`);

/**
 * Ce qu'il faut enregistrer après une lecture du compte : séances nouvelles ou mises à jour, allure apprise.
 * Rien si tout est déjà fait. La suite de la semaine se refait ensuite toute seule.
 */
export function demandesWhoop({ profil, sport, whoop, whoopEtat, depart }: Compte, aujourdhui: string): DemandeHorsLigne[] {
  if (!whoopEtat) return [];
  // Une séance de l'appli est ouverte aujourd'hui : Whoop la complétera une fois terminée, au lieu d'en ajouter une deuxième
  const ouverte = sport.enCours?.donnees.date === aujourdhui;
  const lignes = whoop.filter((l) => l.type === "seance" && l.whoop_id && !(ouverte && l.jour === aujourdhui));
  if (!lignes.length) return [];

  const base = { ...donneesSport({ ...profil, whoopIgnorees: [...(profil.whoopIgnorees ?? []), ...whoopEtat.annulees] }, sport), depart };
  // La semaine d'abord : sans elle, on ne saurait pas ce qui était prévu
  const d = profil.sportReglages ? { ...base, plansSport: majSemaines(base, aujourdhui, lundiDe(aujourdhui)) } : base;
  const fins = new Map(lignes.map((l) => [ID_WHOOP + l.whoop_id, finDe(l)]));
  const { seances } = appliquerWhoop(d, lignes, aujourdhui, (l) => ({ id: ID_WHOOP + l.whoop_id, noteeLe: enIso(finDe(l)) }));

  const avant = new Map(d.seances.map((s) => [s.id, s]));
  const gardees = new Set(seances.map((s) => s.id));
  // Datée de la fin de la séance : si elle est annulée ailleurs au même moment, l'annulation gagne
  const debut = Math.max(instant(whoopEtat.connecteLe), instant(depart?.le)) + 1;
  /** Datée juste après la version lue : un ressenti noté sur un autre téléphone gagne */
  const apres = (id: string) => enIso(instant(sport.seancesLe[id]) + 1);
  const nouvelles = seances.filter((s) => !avant.has(s.id));
  const changees = seances.filter((s) => avant.has(s.id) && sport.seancesLe[s.id] && enTexte(s) !== enTexte(avant.get(s.id)));
  const demandes: DemandeHorsLigne[] = [
    ...nouvelles.map((s): DemandeHorsLigne => ({ table: "seances_sport", action: "poser", cle: s.id, valeur: s, quand: enIso(Math.max(fins.get(s.id) ?? 0, debut)) })),
    ...changees.map((s): DemandeHorsLigne => ({ table: "seances_sport", action: "corriger", cle: s.id, valeur: s, quand: apres(s.id) })),
    ...d.seances.filter((s) => !gardees.has(s.id) && sport.seancesLe[s.id]).map((s): DemandeHorsLigne => ({ table: "seances_sport", action: "supprimer", cle: s.id, quand: apres(s.id) })),
  ];
  if (!demandes.length) return [];

  const course = nouvelles.find((s) => s.type === "footing");
  // Une allure apprise n'est jamais effacée par un import
  const apprises = course ? demandesRejouees({ ...d, seances }, course, sport.references).filter((x) => !(x.table === "references_sport" && "seance" in x.valeur && x.valeur.seance === null)) : [];
  return [...demandesSemaines(base.plansSport, d.plansSport, sport.semainesLe, aujourdhui), ...demandes, ...apprises];
}

/** Whoop vient d'être déconnecté : ses séances partent, ses chiffres quittent celles notées à la main, l'allure est recalculée */
export function demandesSansWhoop({ profil, sport }: Pick<Compte, "profil" | "sport">): DemandeHorsLigne[] {
  const retirees = sport.seances.filter((s) => s.source === "whoop");
  const completees = sport.seances.filter((s) => s.source !== "whoop" && s.whoop);
  const sans = (s: Seance): Seance => {
    const reste = { ...s };
    delete reste.whoop;
    return reste;
  };
  const d = donneesSport(profil, { ...sport, seances: sport.seances.filter((s) => s.source !== "whoop").map(sans) });
  const course = retirees.find((s) => s.type === "footing");
  return [
    ...retirees.map((s): DemandeHorsLigne => ({ table: "seances_sport", action: "supprimer", cle: s.id })),
    ...completees.map((s): DemandeHorsLigne => ({ table: "seances_sport", action: "corriger", cle: s.id, valeur: sans(s) })),
    ...(course ? demandesRejouees(d, course, sport.references) : []),
  ];
}
