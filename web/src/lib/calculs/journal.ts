import type { JournalNote, LigneJournal, RepasId } from "@/lib/types";
import { dateLongue, ecartEnJours } from "./dates";

// Ranger le journal des repas. Sans la table des aliments : ces fonctions servent à tous les écrans.

export type LigneCompte = { id: string; jour: string; repas: RepasId; ordre: number; aliment_id: string; mange: number | null; prevu: number | null; portion: string | null };

const sansCle = <T extends object>(objet: T, cle: string) => Object.fromEntries(Object.entries(objet).filter(([c]) => c !== cle)) as T;

/** Retire une ligne, où qu'elle soit. Un repas ou un jour vide disparaît. */
export function retirerLigne(journal: JournalNote, id: string): JournalNote {
  for (const [jour, repas] of Object.entries(journal))
    for (const [nom, lignes] of Object.entries(repas) as [RepasId, LigneJournal[]][])
      if (lignes.some((l) => l.id === id)) {
        const reste = lignes.filter((l) => l.id !== id);
        const jourRange = reste.length ? { ...repas, [nom]: reste } : sansCle(repas, nom);
        return Object.keys(jourRange).length ? { ...journal, [jour]: jourRange } : sansCle(journal, jour);
      }
  return journal;
}

/** Ajoute une ligne à sa place, ou remplace celle qui a le même numéro */
export function poserLigne(journal: JournalNote, l: LigneCompte): JournalNote {
  const sans = retirerLigne(journal, l.id);
  const ligne: LigneJournal = {
    id: l.id, ordre: l.ordre, alimentId: l.aliment_id, mange: l.mange, prevu: l.prevu, ...(l.portion ? { portion: l.portion } : {}),
  };
  const lignes = [...(sans[l.jour]?.[l.repas] ?? []), ligne].sort((a, b) => a.ordre - b.ordre || (a.id < b.id ? -1 : 1));
  return { ...sans, [l.jour]: { ...sans[l.jour], [l.repas]: lignes } };
}

export function rangerJournal(lignes: LigneCompte[]): JournalNote {
  const journal: JournalNote = {};
  for (const l of lignes) {
    const jour = (journal[l.jour] ??= {});
    jour[l.repas] = poserLigne({ [l.jour]: { [l.repas]: jour[l.repas] ?? [] } }, l)[l.jour][l.repas];
  }
  return journal;
}

export const trouverLigne = (journal: JournalNote, id: string) =>
  Object.values(journal).flatMap((jour) => Object.values(jour).flat()).find((l) => l.id === id);

/** La place d'une nouvelle ligne : à la fin du repas */
export const ordreSuivant = (lignes: LigneJournal[]) => Math.max(-1, ...lignes.map((l) => l.ordre)) + 1;

/** « Aujourd'hui, lundi 28 décembre », « Hier, … », ou la date */
export function libelleJour(cle: string, aujourdhui: string): string {
  const nom = { "-1": "Hier", "0": "Aujourd’hui", "1": "Demain" }[String(ecartEnJours(aujourdhui, cle))];
  return nom ? `${nom}, ${dateLongue(cle).toLowerCase()}` : dateLongue(cle);
}
