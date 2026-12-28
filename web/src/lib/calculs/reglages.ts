import type { FrequenceSport, IntensiteId, ObjectifId, RythmeId, Sexe, TravailId } from "@/lib/types";

// ajustement : « deficit » ou « surplus » selon le rythme choisi, ou un écart fixe en kcal par jour
// proteines : grammes par kg de poids de référence
// poids : l'objectif a un poids visé (et donc un rythme) ; epreuve : des questions en plus
export type Objectif = {
  nom: string;
  detail: string;
  ajustement: "deficit" | "surplus" | number;
  proteines: number;
  poids?: boolean;
  epreuve?: boolean;
};
export type Rythme = { nom: string; detail: string; deficit: number; surplus: number };

export const OBJECTIFS: Record<ObjectifId, Objectif> = {
  perte:       { nom: 'Perte de poids', detail: 'Déficit modéré', ajustement: 'deficit', proteines: 1.8, poids: true },
  masse:       { nom: 'Prise de masse', detail: 'Léger surplus, protéines hautes', ajustement: 'surplus', proteines: 2.0, poids: true },
  maintien:    { nom: 'Maintien', detail: 'Rester à ton poids', ajustement: 0, proteines: 1.6 },
  recompo:     { nom: 'Recomposition', detail: 'Perdre du gras et prendre du muscle, à poids presque stable', ajustement: -200, proteines: 2.2 },
  endurance:   { nom: 'Endurance', detail: 'Courir, rouler ou nager plus longtemps', ajustement: 0, proteines: 1.6 },
  performance: { nom: 'Performance dans un sport', detail: 'Foot, tennis, combat : vitesse et explosivité', ajustement: 0, proteines: 1.8, epreuve: true },
  evenement:   { nom: 'Préparer un événement', detail: 'Une course, un triathlon, avec une date', ajustement: 0, proteines: 1.6, epreuve: true },
  forme:       { nom: 'Remise en forme', detail: 'Reprendre après un long arrêt', ajustement: 0, proteines: 1.6 },
  bienetre:    { nom: 'Bien-être', detail: 'Énergie, sommeil, stress, sans objectif de poids', ajustement: 0, proteines: 1.4 }
};

export const TRAVAILS: Record<TravailId, { nom: string; detail: string; facteur: number }> = {
  assis:    { nom: 'Assis', detail: 'Bureau, études, peu de marche', facteur: 1.2 },
  debout:   { nom: 'Debout', detail: 'Vente, enseignement, beaucoup de marche', facteur: 1.3 },
  physique: { nom: 'Physique', detail: 'Chantier, manutention, port de charges', facteur: 1.45 }
};

// Fréquence par semaine, et ce que cela ajoute au niveau d’activité
export const SPORTS: Record<FrequenceSport, { nom: string; ajout: number }> = {
  '0':   { nom: 'Pas de sport', ajout: 0 },
  '1-2': { nom: '1 à 2 fois par semaine', ajout: 0.175 },
  '3-4': { nom: '3 à 4 fois par semaine', ajout: 0.35 },
  '5+':  { nom: '5 fois ou plus par semaine', ajout: 0.525 }
};

export const LISTE_SPORTS = [
  'Course à pied', 'Trail', 'Marche ou randonnée', 'Vélo', 'Natation', 'Triathlon',
  'Musculation', 'CrossFit ou fitness', 'Football', 'Basket', 'Handball', 'Rugby', 'Volley',
  'Tennis', 'Padel', 'Badminton', 'Sports de combat', 'Danse', 'Escalade', 'Ski', 'Autre'
];

// Pour un sport « Autre », l’intensité ajuste l’apport du sport
export const INTENSITES: Record<IntensiteId, { nom: string; detail: string; coef: number }> = {
  legere:  { nom: 'Légère', detail: 'Tu peux parler sans difficulté', coef: 0.7 },
  moderee: { nom: 'Modérée', detail: 'Tu es essoufflé mais tu tiens la distance', coef: 1 },
  intense: { nom: 'Intense', detail: 'Tu es vite à bout de souffle', coef: 1.3 }
};

export const RYTHMES: Record<RythmeId, Rythme> = {
  tranquille: { nom: 'Tranquille', detail: 'Sans pression', deficit: 250, surplus: 150 },
  normal:     { nom: 'Normal', detail: 'Le bon équilibre', deficit: 500, surplus: 250 },
  rapide:     { nom: 'Rapide', detail: 'Plus exigeant', deficit: 750, surplus: 400 }
};

export const JOURS = [
  { id: 'lun', court: 'L', nom: 'Lundi' }, { id: 'mar', court: 'M', nom: 'Mardi' },
  { id: 'mer', court: 'M', nom: 'Mercredi' }, { id: 'jeu', court: 'J', nom: 'Jeudi' },
  { id: 'ven', court: 'V', nom: 'Vendredi' }, { id: 'sam', court: 'S', nom: 'Samedi' },
  { id: 'dim', court: 'D', nom: 'Dimanche' }
];

export const KCAL_PAR_KG = 7700; // environ 7 700 kcal pour 1 kg de graisse
export const AGE_DEFICIT = 18; // pas de déficit avant 18 ans
export const MINIMUM_KCAL: Record<Sexe, number> = { homme: 1500, femme: 1200 }; // jamais en dessous

/** Le nom du sport pratiqué, tel que l'utilisateur l'a écrit pour « Autre » */
export function nomDuSport(nom: string, autre?: string): string {
  return nom === "Autre" && autre ? autre : nom;
}
