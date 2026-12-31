import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { DonneesSport, Ressenti, Seance } from "@/lib/types";
import { demandesApprises, demandesRejouees } from "./apprises";
import { majSemaines } from "./demandes";
import { enregistrerSeance } from "./enregistrer";
import { ID_WHOOP } from "./importer-whoop";
import type { LigneReference } from "./ranger-sport";
import { changementsPlan, photoPlan } from "./semaine";

// Ce qu'il faut enregistrer quand on note, corrige ou annule une séance.
// La semaine n'y est pas : elle se refait toute seule, voir demandes.ts.

export type Changement = ReturnType<typeof changementsPlan>[number];
export type SeanceNotee = { seance: Seance; demandes: DemandeHorsLigne[]; changements: Changement[] };
/** Le profil contient les références lues dans leur table. lignes : cette table. */
export type Carnet = { d: DonneesSport; lignes: LigneReference[]; aujourdhui: string };

const poser = (s: Seance, action: "poser" | "corriger"): DemandeHorsLigne => ({ table: "seances_sport", action, cle: s.id, valeur: s });

/** Une nouvelle séance : ce qui a été fait, ses références, et ce qu'elle change dans la suite */
export function noterSeance({ d, lignes, aujourdhui }: Carnet, donnees: Omit<Seance, "id" | "noteeLe">, id: string, maintenant: Date): SeanceNotee {
  const { seance, seances, profil } = enregistrerSeance(d, { ...donnees, id, noteeLe: maintenant.toISOString() } as Seance, aujourdhui);
  // Comme l'ancienne appli : les records viennent des séances faites comme prévu
  if (seance.statut !== "fait") delete seance.records;
  const apres = { ...d, seances, profil };
  const plansSport = majSemaines(apres, aujourdhui, ajouterJours(lundiDe(aujourdhui), 7));
  return {
    seance,
    demandes: [poser(seance, "poser"), ...demandesApprises(d.profil, profil, seance, lignes)],
    changements: seance.statut === "fait" ? [] : changementsPlan({ ...apres, plansSport }, aujourdhui, photoPlan(d, aujourdhui)),
  };
}

/** Annuler : la séance disparaît, et les charges et l'allure d'avant reviennent */
export function annulerSeance({ d, lignes }: Carnet, s: Seance): DemandeHorsLigne[] {
  const reste = { ...d, seances: d.seances.filter((x) => x.id !== s.id) };
  // Venue de l'ancienne appli, une séance Whoop a un autre identifiant : l'annuler aussi sous celui de Whoop, sinon elle reviendrait
  const cles = new Set([s.id, ...(s.source === "whoop" && s.whoop?.id ? [ID_WHOOP + s.whoop.id] : [])]);
  return [...[...cles].map((cle): DemandeHorsLigne => ({ table: "seances_sport", action: "supprimer", cle })), ...demandesRejouees(reste, s, lignes)];
}

/** Le même ressenti touché deux fois : effacé */
export const changerRessenti = (s: Seance, r: Ressenti): DemandeHorsLigne[] => [poser({ ...s, ressenti: s.ressenti === r ? null : r }, "corriger")];
/** Whoop a cru que c'était la séance prévue : elle reste, en plus, et la prévue est de nouveau à faire */
export function mettreEnPlus(s: Seance): DemandeHorsLigne[] {
  const seance: Seance = { ...s, statut: "ajoutee", enPlus: true };
  delete seance.planId;
  return [poser(seance, "corriger")];
}
export const leverDouleur = (s: Seance, aujourdhui: string): DemandeHorsLigne[] => (s.douleur ? [poser({ ...s, douleur: { ...s.douleur, levee: aujourdhui } }, "corriger")] : []);

/** Les charges d'une séance déjà notée. Une charge corrigée ou effacée ne compte plus. */
export function changerCharges({ d, lignes }: Carnet, s: Seance, charges: NonNullable<Seance["charges"]>, maintenant: Date): DemandeHorsLigne[] {
  const { charges: avant, ...reste } = s;
  const apres: Seance = { ...reste, noteeLe: maintenant.toISOString(), ...(Object.keys(charges).length ? { charges } : {}) };
  const suite = { ...d, seances: d.seances.map((x) => (x.id === s.id ? apres : x)) };
  return [poser(apres, "corriger"), ...demandesRejouees(suite, { ...s, charges: { ...avant, ...charges } }, lignes)];
}
