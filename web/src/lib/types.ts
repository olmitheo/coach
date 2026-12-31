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

export type RappelId = "dejeuner" | "diner" | "seance" | "pesee" | "bilan" | "felicitations";
export type ReglagesNotifications = {
  /** Activées au moins une fois sur un téléphone de ce compte */
  active?: boolean;
  rappels?: Partial<Record<RappelId, { on?: boolean; heure?: string }>>;
  joursPesee?: string[];
};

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
  sportReglages?: ReglagesSport;
  preferencesSport?: Partial<Record<TypePref, GoutSport>>;
  /** Les séances posées avec le coach, par jour */
  modifsSport?: Record<string, SeancePrevue>;
  /** Ce que l'utilisateur a écrit : aliments refusés, allergies */
  coachNotes?: { refus?: string; allergies?: string };
  notifications?: ReglagesNotifications;
  /** Les séances Whoop annulées */
  whoopIgnorees?: string[];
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
  marque?: string;
  /** Le code-barres */
  code?: string;
  /** off : Open Food Facts. etiquette : recopié à la main. */
  origine?: string;
  /** Aliment créé puis supprimé, gardé pour les anciens repas */
  supprime?: boolean;
};

export type LigneRepas = { id?: string; alimentId: string; mange?: number | null; prevu?: number | null; portion?: unknown };
/** Un aliment utilisé récemment, avec la dernière quantité. unite : « oeuf », « g »… (un numéro dans les très anciens). */
export type Recent = { alimentId: string; unite?: string | number; nombre?: number | null };
export type Plat = { id: string; nom: string; lignes: LigneRepas[] };
/** Une ligne du journal telle qu'elle est dans le compte. ordre : sa place dans le repas. */
export type LigneJournal = { id: string; ordre: number; alimentId: string; mange: number | null; prevu: number | null; portion?: string };
export type JournalNote = Record<string, Partial<Record<RepasId, LigneJournal[]>>>;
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

// ----- Le sport -----

export type Ressenti = "facile" | "correct" | "difficile";
export type LieuId = "salle" | "maison" | "dehors";
export type NiveauSport = "debutant" | "pratique" | "habitue";
export type GoutSport = "aime" | "ok" | "pasTrop";
export type TypePref = "course" | "fractionne" | "velo" | "rameur" | "salle" | "poids" | "mobilite";
export type ZoneMuscu = "haut" | "bas" | "complet";

export type ReferenceMuscu = { kg?: number; reps?: number; rir?: number; rm?: number; date?: string; source?: string };
export type ReferencesSport = {
  /** Allures en secondes par km, temps en secondes */
  course?: { facile?: number; temps5?: number; date5?: string; temps10?: number; date10?: string };
  muscu?: Record<string, ReferenceMuscu>;
};
export type ReglagesSport = {
  seances: number;
  lieux?: LieuId[];
  niveauMuscu: NiveauSport;
  niveauCourse: NiveauSport;
  /** Les exercices bloqués */
  exclus?: string[];
  debut?: string;
  connait?: boolean;
  references?: ReferencesSport;
  referencesDate?: string;
  propositionVue?: { muscu?: string; course?: string };
};

export type SerieFaite = { kg?: number | null; reps?: number | string | null; fait?: boolean };
/** La séance de muscu commencée, pas encore notée. Une seule par personne. id : celui qu'aura la séance notée. */
export type SeanceEnCours = {
  id: string;
  /** L'heure du dernier changement */
  le: string;
  donnees: {
    planId?: string; date: string; titre: string; focus?: ZoneMuscu; duree?: number;
    /** Au poids du corps : des tours au lieu de séries */
    circuit: boolean;
    exercices: { id: string; nom: string; reps?: string; repos?: number; avecKg: boolean; series: SerieFaite[] }[];
  };
};
export type SeanceWhoop = { id?: string; sport?: string | null; kcal?: number | null; fcMoy?: number | null; fcMax?: number | null; effort?: number | null };
/** Ce qui a vraiment été fait */
export type Seance = {
  id: string;
  date: string;
  statut: "fait" | "autre" | "ajoutee" | "pas-faite";
  type: string;
  ressenti?: Ressenti | null;
  planId?: string;
  source?: string;
  variante?: string;
  zone?: ZoneMuscu;
  focus?: ZoneMuscu;
  sorte?: string;
  duree?: number | null;
  distance?: number | null;
  allure?: number | null;
  douleur?: { zone: string; levee?: string };
  repsTenues?: boolean | null;
  series?: Record<string, SerieFaite[]>;
  charges?: Record<string, { kg: number; reps: number }>;
  records?: string[];
  resultats?: { distance?: number; charges?: Record<string, number>; chargesApprentissage?: Record<string, number>; reps?: Record<string, number> };
  whoop?: SeanceWhoop;
  /** Séance Whoop gardée en plus de la séance prévue */
  enPlus?: boolean;
  /** L'heure où elle a été notée : dans quel ordre rejouer les références */
  noteeLe?: string;
};

export type LigneExercice = { id: string; series?: number; reps?: string; repos?: number; duree?: number };
/** Une séance prévue par l'appli */
export type SeancePrevue = {
  id?: string;
  type: "muscu" | "cardio" | "leger" | "recup" | "test" | "padel" | "repos";
  intensite: "intense" | "modere" | "leger" | "repos" | "test";
  titre: string;
  description?: string;
  duree?: number;
  exercices?: LigneExercice[];
  focus?: ZoneMuscu;
  zone?: ZoneMuscu;
  variante?: string;
  mode?: "salle" | "poids";
  court?: boolean;
  sorte?: string;
  allureType?: string;
  allureTexte?: string;
  footing?: boolean;
  pourquoi?: string;
  styleTexte?: string;
  progres?: string;
  nouveaute?: string;
  /** Nouvel exercice -> celui qu'il remplace */
  remplacements?: Record<string, string>;
  pause?: boolean;
  lendemainTournoi?: boolean;
  veilleTournoi?: boolean;
  legere?: boolean;
  /** La séance d'origine, quand celle-ci est une version légère */
  normale?: SeancePrevue;
};
export type PlanSemaine = {
  jours: Record<string, SeancePrevue>;
  allegee?: "reprise" | "maintien" | "dur" | null;
  genere?: string;
  version?: number;
  choixRecup?: Record<string, "legere" | "normale">;
  /** Un résumé de ce qui a servi à la construire, voir sport/empreinte.ts */
  empreinte?: string;
};
/** Les semaines prévues, par lundi */
export type PlansSport = Record<string, PlanSemaine>;

/** Ce dont les calculs du sport ont besoin */
export type DonneesSport = {
  profil: Profil;
  seances: Seance[];
  tournois: string[];
  plansSport: PlansSport;
  /** « squat-barre:oui » : remplie dans les réglages, « :non » : vidée */
  referencesSaisies?: string[];
  /** Le nouveau départ (« Recommencer l'installation ») */
  depart?: { date: string } | null;
};

// ----- Les menus -----

export type ModeMenus = "routine" | "mixte" | "variete" | "sans";
/** Un ingrédient : a = aliment, g = grammes */
export type LigneMenu = { a: string; g: number };
/** Un repas prévu : r = recette, k = kcal visées ; fixe : choisi à la main, ses quantités ne bougent plus */
/** seul : choisi alors que les menus étaient arrêtés. Il s'affiche quand même, sans les réactiver. */
export type RepasPrevu = { r: string; k?: number; lignes?: LigneMenu[]; sans?: string[]; fixe?: boolean; seul?: boolean };
export type JourMenu = { cible: number; repas: Partial<Record<RepasId, RepasPrevu>> };
export type Menus = {
  mode: ModeMenus;
  /** Par lundi, puis par jour */
  semaines: Record<string, Record<string, JourMenu>>;
  /** Par recette : 1 (aimé) ou -1 */
  avis: Record<string, number>;
  /** Par recette : la dernière fois qu'elle a été mangée */
  mange: Record<string, string>;
  /** Par aliment : les quantités corrigées au bilan */
  ajust: Record<string, { f: number; date: string }>;
  placard: string[];
  /** Par lundi, puis par aliment : les grammes cochés */
  courses: Record<string, Record<string, number>>;
  coursesVues?: string;
};
export type DonneesMenus = Donnees & { menus: Menus; poidsUnites?: Record<string, number> };

/** Une ligne de whoop_donnees */
export type LigneWhoop = { type: "cycle" | "recuperation" | "sommeil" | "seance"; whoop_id?: string; jour: string; donnees: DonneesWhoop };
export type DonneesWhoop = {
  etat?: string;
  score?: number | null;
  performance?: number | null;
  calibrage?: boolean;
  sieste?: boolean;
  minutes?: number | null;
  debut?: string;
  fin?: string | null;
  decalage?: string | null;
  sport?: string | null;
  effort?: number | null;
  kcal?: number | null;
  distance?: number | null;
  fcMoy?: number | null;
  fcMax?: number | null;
  /** Au repos, avec la récupération */
  fcRepos?: number | null;
  /** La variabilité de la fréquence cardiaque, en ms */
  vfc?: number | null;
};
/** Le Whoop relié au compte. Les jetons, eux, ne sortent jamais de Supabase. */
export type EtatWhoop = {
  connecteLe: string;
  derniereSynchro: string | null;
  /** Whoop demande de redonner l'autorisation */
  aRenouveler: boolean;
  /** Les séances Whoop annulées ici : elles ne reviennent pas */
  annulees: string[];
};

/** Une notification à envoyer. La clé évite de l'envoyer deux fois. */
export type Evenement = { cle: string; titre: string; texte: string; lien: string };
