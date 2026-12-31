import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { DetailLien } from "@/lib/calculs/liens";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import type { Modification } from "@/lib/formes/modifications";

// Ce que le téléphone garde (IndexedDB) : une copie pour lire, une file pour envoyer.
// Supabase reste la source : tout peut être effacé ici, sauf ce qui attend encore d'être envoyé.

/**
 * attente : pas encore confirmée. faite : dans le compte, gardée jusqu'à la prochaine lecture du compte.
 * douteuse : le compte n'a rien changé, mais c'est peut-être normal (réponse perdue la
 * première fois, ligne déjà supprimée ailleurs). La prochaine lecture le dira.
 * ignoree : un changement plus récent existait. refusee : valeur impossible. Ces deux-là attendent d'être lues.
 */
export type EtatEntree = "attente" | "faite" | "douteuse" | "ignoree" | "refusee";
export type Entree = {
  numero: number;
  compte: string;
  modification: Modification;
  etat: EtatEntree;
  /** Déjà partie une fois, sans réponse reçue */
  essayee?: boolean;
  /** L'heure du serveur à la confirmation */
  le?: string;
};

/** À augmenter si la forme de la copie change : une ancienne copie est alors oubliée, puis relue du compte */
export const VERSION_COPIE = 10;
type Copie = { version: number; donnees: DonneesProfil };

/** « Ce qu'on remarque » : calculé sur le serveur une fois par semaine, gardé ici. Changer sa forme : augmenter VERSION_COPIE. */
export type Remarques = {
  version: number;
  compte: string;
  /** Le jour du calcul */
  date: string;
  /** Quelle liaison Whoop a servi : sa date. null : sans Whoop. */
  historique: string | null;
  liste: string[];
  details: DetailLien[];
  nuits: number;
  recups: number;
  /** La première nuit comptée */
  depuis: string | null;
};

interface Schema extends DBSchema {
  file: { key: number; value: Omit<Entree, "numero"> & { numero?: number } };
  copie: { key: "copie"; value: Copie };
  remarques: { key: string; value: Remarques };
  /** Les jours où l'appli a été ouverte sans réseau, pour la flamme */
  ouvertures: { key: [string, string]; value: { compte: string; jour: string } };
}
export type Base = IDBPDatabase<Schema>;

let ouverte: Promise<Base> | null = null;

function ouvrir(): Promise<Base> {
  ouverte ??= openDB<Schema>("coach", 2, {
    upgrade(base, avant) {
      if (avant < 2) base.createObjectStore("remarques", { keyPath: "compte" });
      if (avant >= 1) return;
      base.createObjectStore("file", { keyPath: "numero", autoIncrement: true });
      base.createObjectStore("copie");
      base.createObjectStore("ouvertures", { keyPath: ["compte", "jour"] });
    },
    // Une version plus récente de l'appli attend : on lui laisse la place
    blocking: () => fermer(),
    terminated: () => { ouverte = null; },
  }).catch((erreur) => {
    ouverte = null;
    throw erreur;
  });
  return ouverte;
}

function fermer() {
  void ouverte?.then((base) => base.close()).catch(() => {});
  ouverte = null;
}

/** L'iPhone coupe parfois la base quand l'appli passe en arrière-plan : on la rouvre une fois */
export async function avecBase<T>(faire: (base: Base) => Promise<T>): Promise<T> {
  try {
    return await faire(await ouvrir());
  } catch {
    fermer();
    return faire(await ouvrir());
  }
}
