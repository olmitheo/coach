import type { Database } from "@/lib/database.types";

// Ce que contient « Exporter mes données ». Une nouvelle table oubliée ici : la vérification des types échoue.

type Tables = Database["public"]["Tables"];
type Colonne<T extends keyof Tables> = keyof Tables[T]["Row"] & string;
type Exportee<T extends keyof Tables> = {
  description: string;
  /** Un ordre fixe, pour n'oublier aucune ligne entre deux pages */
  ordre: Colonne<T>[];
  /** Absent : tout. Présent : ces colonnes seulement. */
  colonnes?: Colonne<T>[];
};

export const TABLES_EXPORT = {
  profils: { description: "Profil, objectif, réglages, allergies, tournois, flamme", ordre: ["user_id"] },
  lignes_repas: { description: "Aliments notés, jour par jour", ordre: ["id"] },
  pesees: { description: "Pesées (kg)", ordre: ["jour"] },
  plats: { description: "Plats enregistrés", ordre: ["id"] },
  favoris: { description: "Aliments favoris", ordre: ["aliment_id"] },
  aliments_perso: { description: "Aliments ajoutés à la main ou scannés", ordre: ["id"] },
  creatine_jours: { description: "Jours de créatine", ordre: ["jour"] },
  menus_jours: { description: "Menus prévus, jour par jour", ordre: ["jour"] },
  menus_recettes: { description: "Avis sur les recettes", ordre: ["recette"] },
  menus_aliments: { description: "Placard et quantités ajustées", ordre: ["aliment_id"] },
  courses: { description: "Articles cochés dans les courses", ordre: ["lundi", "aliment_id"] },
  seances_sport: { description: "Séances faites", ordre: ["id"] },
  semaines_sport: { description: "Semaines de sport prévues", ordre: ["lundi"] },
  references_sport: { description: "Charges et allures de référence", ordre: ["cle"] },
  seance_en_cours: { description: "Séance commencée, pas encore finie", ordre: ["user_id"] },
  whoop_donnees: { description: "Données copiées depuis Whoop", ordre: ["type", "whoop_id"] },
  // Jamais les jetons : ils ouvrent ton compte Whoop
  whoop_connexions: { description: "Date de connexion à Whoop (sans les clés d’accès)", ordre: ["user_id"], colonnes: ["connecte_le", "derniere_synchro"] },
  coach_messages: { description: "Conversation avec le coach", ordre: ["cree_le", "id"] },
  notif_prevues: { description: "Rappels programmés ou envoyés", ordre: ["cle"] },
  // Sans l'adresse ni les clés du téléphone : elles permettraient de lui envoyer des notifications
  notif_abonnements: { description: "Téléphones qui reçoivent les rappels (sans leurs clés techniques)", ordre: ["endpoint"], colonnes: ["fuseau", "modifie_le"] },
  consentements: { description: "Accords donnés ou retirés", ordre: ["id"] },
  suppressions: { description: "Éléments supprimés (leur identifiant et la date)", ordre: ["nom_table", "cle"] },
} satisfies { [T in keyof Tables]?: Exportee<T> };

/** Réservées au serveur, sans rien d'utile pour toi : un mot de passe interne, des codes jetables, des compteurs du futur coach */
type Reservees = "notif_cle_cron" | "whoop_etats" | "photos_compteur" | "coach_compteur";

export type TableExport = keyof typeof TABLES_EXPORT;
// Toute table est soit exportée, soit réservée : sinon, cette ligne ne compile plus
true satisfies [Exclude<keyof Tables, TableExport | Reservees>] extends [never] ? true : never;

export const NOMS_EXPORT = Object.keys(TABLES_EXPORT) as [TableExport, ...TableExport[]];
export const LIGNES_PAR_PAGE = 500;
