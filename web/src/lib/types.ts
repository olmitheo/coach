// La forme des données de l'appli, telles que les calculs les reçoivent.
// Le contrôle à la lecture (Zod) est dans src/lib/formes/.

export type Sexe = "homme" | "femme";
export type ObjectifId = "perte" | "masse" | "maintien" | "recompo" | "endurance" | "performance" | "evenement" | "forme" | "bienetre";
export type TravailId = "assis" | "debout" | "physique";
export type FrequenceSport = "0" | "1-2" | "3-4" | "5+";
export type RythmeId = "tranquille" | "normal" | "rapide";
export type IntensiteId = "legere" | "moderee" | "intense";
export type RepasId = "petitdej" | "dejeuner" | "collation" | "diner";

export type Pesee = { date: string; kg: number };

export type DepenseWhoop = { kcal: number; jours?: number; depuis: string; maj?: string; derniere?: string };
export type KcalDatees = { kcal: number; date: string };

export type Pause = { debut: string; fin: string | null; motif?: string };
export type Periode = { debut: string; fin: string };

export type Phase = { numero: number; debut: string; semaines: number; poidsDebut: number; prolongation?: number };
export type Parcours = {
  cle: string;
  debut: string;
  poidsDepart: number;
  paliers: number[];
  phase: Phase;
  palierAtteint: number;
  maintien: (Periode & { semaines?: number }) | null;
  proposition: { date: string } | null;
  felicitation: { palier: number; date: string; poids: number } | null;
  atteint: { date: string; poids: number; choix?: string } | null;
  nouvellePhaseVue?: boolean;
};

export type Epreuve = { sport: string; sportAutre?: string; but?: string; distance?: number | null; date?: string; temps?: string };

export type Profil = {
  sexe: Sexe;
  age: number;
  taille: number;
  poids: number;
  objectif: ObjectifId;
  rythme: RythmeId;
  poidsVise?: number | null;
  travail: TravailId;
  sport: FrequenceSport;
  sportNom?: string;
  sportAutre?: string;
  intensite?: IntensiteId | null;
  jours?: string[];
  epreuve?: Epreuve;
  depenseBracelet?: number;
  depenseWhoop?: DepenseWhoop;
  depenseAjustee?: KcalDatees;
  cibleChoisie?: KcalDatees | null;
  debut?: Pesee;
  parcours?: Parcours | null;
  pause?: Pause | null;
  reprise?: Periode;
  pausesPassees?: Pause[];
  /** Le dernier poids visé atteint, quand on a choisi de rester à ce poids */
  objectifAtteint?: { date: string; poids: number; ancien?: number | null };
};

export type Unite = { cle: string; un: string; plusieurs: string; g: number; affichage?: string };
export type Aliment = {
  id: string;
  nom: string;
  kcal: number;
  p: number;
  g: number;
  l: number;
  nomCiqual?: string;
  source?: string;
  estimation?: boolean;
  unites?: Unite[];
  /** Pour une boisson : les grammes d'1 ml */
  boisson?: number;
  type?: string;
  /** Aliment créé puis supprimé, gardé pour les anciens repas */
  supprime?: boolean;
};

export type LigneRepas = { id?: string; alimentId: string; mange?: number | null; prevu?: number | null; portion?: unknown };
export type JourRepas = Partial<Record<RepasId, LigneRepas[]>>;
export type Journal = Record<string, JourRepas>;

/** Ce dont les calculs de calories ont besoin */
export type Donnees = {
  profil: Profil;
  pesees: Pesee[];
  journal: Journal;
  /** Les aliments créés par l'utilisateur */
  aliments: Aliment[];
  derniereProposition?: string | null;
};

export type MessageFlamme =
  | { type: "joker"; jokers: number; date: string }
  | { type: "repart"; ancienne: number; date: string }
  | { type: "gagne"; date: string };
/** Les jours d'affilée où l'appli a été ouverte */
export type Flamme = { serie: number; record: number; jokers: number; dernier: string | null; message: MessageFlamme | null };

export type Ressenti = "facile" | "correct" | "difficile";
/** Ce qui a vraiment été fait */
export type Seance = {
  id: string;
  date: string;
  statut: "fait" | "autre" | "ajoutee" | "pas-faite";
  type: string;
  ressenti?: Ressenti | null;
};

/** Une ligne de whoop_donnees */
export type LigneWhoop = { type: "cycle" | "recuperation" | "sommeil" | "seance"; whoop_id?: string; jour: string; donnees: DonneesWhoop };
export type DonneesWhoop = {
  etat?: string;
  score?: number | null;
  calibrage?: boolean;
  sieste?: boolean;
  minutes?: number | null;
  debut?: string;
  fin?: string | null;
  decalage?: string;
  sport?: string;
  effort?: number | null;
  kcal?: number | null;
  distance?: number | null;
  fcMoy?: number | null;
  fcMax?: number | null;
};

/** Une notification à envoyer. La clé évite de l'envoyer deux fois. */
export type Evenement = { cle: string; titre: string; texte: string; lien: string };
