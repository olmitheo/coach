// ============================================================
// calculs.js : les calories, les macros, le poids moyen
// ============================================================

// ----- Les objectifs (repris du document du projet) -----
// ajustement : comment les calories bougent par rapport à la dépense
//   'deficit' / 'surplus' : selon le rythme choisi ; un nombre : écart fixe en kcal par jour
// proteines : grammes par kg de poids de référence
// poids : true si l'objectif a un poids visé (et donc un rythme)
// epreuve : true si l'on pose des questions en plus (sport, but, distance, date, temps visé)
const OBJECTIFS = {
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

// ----- L'activité : le travail, puis le sport déjà pratiqué -----
const TRAVAILS = {
  assis:    { nom: 'Assis', detail: 'Bureau, études, peu de marche', facteur: 1.2 },
  debout:   { nom: 'Debout', detail: 'Vente, enseignement, beaucoup de marche', facteur: 1.3 },
  physique: { nom: 'Physique', detail: 'Chantier, manutention, port de charges', facteur: 1.45 }
};
// Combien de fois par semaine, et ce que cela ajoute au niveau d'activité
// ('0' = pas de sport)
const SPORTS = {
  '0':   { nom: 'Pas de sport', ajout: 0 },
  '1-2': { nom: '1 à 2 fois par semaine', ajout: 0.175 },
  '3-4': { nom: '3 à 4 fois par semaine', ajout: 0.35 },
  '5+':  { nom: '5 fois ou plus par semaine', ajout: 0.525 }
};

// La liste des sports proposés (pratique actuelle, ou sport de l'événement)
const LISTE_SPORTS = [
  'Course à pied', 'Trail', 'Marche ou randonnée', 'Vélo', 'Natation', 'Triathlon',
  'Musculation', 'CrossFit ou fitness', 'Football', 'Basket', 'Handball', 'Rugby', 'Volley',
  'Tennis', 'Padel', 'Badminton', 'Sports de combat', 'Danse', 'Escalade', 'Ski', 'Autre'
];

// Pour un sport « Autre », l'intensité ajuste l'apport du sport au niveau d'activité
const INTENSITES = {
  legere:  { nom: 'Légère', detail: 'Tu peux parler sans difficulté', coef: 0.7 },
  moderee: { nom: 'Modérée', detail: 'Tu es essoufflé mais tu tiens la distance', coef: 1 },
  intense: { nom: 'Intense', detail: 'Tu es vite à bout de souffle', coef: 1.3 }
};

// Le nom du sport pratiqué, tel que l'utilisateur l'a écrit pour « Autre »
function nomDuSport(nom, autre) {
  return nom === 'Autre' && autre ? autre : nom;
}

// ----- Le rythme, toujours dans les limites de sécurité -----
// Pour une perte : kg par semaine (repère de sécurité : 0,5 à 0,9 kg, ou moins pour aller doucement).
// Pour une prise de masse : surplus en kcal par jour.
const RYTHMES = {
  tranquille: { nom: 'Tranquille', detail: 'Sans pression', perte: 0.35, surplus: 150 },
  normal:     { nom: 'Normal', detail: 'Le bon équilibre', perte: 0.5, surplus: 250 },
  rapide:     { nom: 'Rapide', detail: 'Plus exigeant, toujours sans danger', perte: 0.8, surplus: 400 }
};

const JOURS = [
  { id: 'lun', court: 'L', nom: 'Lundi' }, { id: 'mar', court: 'M', nom: 'Mardi' },
  { id: 'mer', court: 'M', nom: 'Mercredi' }, { id: 'jeu', court: 'J', nom: 'Jeudi' },
  { id: 'ven', court: 'V', nom: 'Vendredi' }, { id: 'sam', court: 'S', nom: 'Samedi' },
  { id: 'dim', court: 'D', nom: 'Dimanche' }
];

const KCAL_PAR_KG = 7700;        // environ 7 700 kcal pour 1 kg de graisse
const MINIMUM_KCAL = { homme: 1500, femme: 1200 }; // jamais en dessous, quel que soit l'objectif

// Les anciens profils (première version) avaient un seul choix « activité » : on le convertit
function migrerProfil(p) {
  if (!p) return p;
  if (p.activite && !p.travail) {
    const anciens = { sedentaire: '0', legere: '1-2', moderee: '3-4', elevee: '5+' };
    p.travail = 'assis';
    p.sport = anciens[p.activite] || '1-2';
    delete p.activite;
  }
  if (!p.rythme) p.rythme = 'normal';
  if (!p.jours) p.jours = [];
  // Objectifs retirés : « Perte de gras » devient « Perte de poids », « Force » devient « Maintien »
  if (p.objectif === 'gras') p.objectif = 'perte';
  if (p.objectif === 'force') p.objectif = 'maintien';
  if (p.sportNom === 'Badminton ou padel') p.sportNom = 'Padel';
  if (p.epreuve && p.epreuve.sport === 'Badminton ou padel') p.epreuve.sport = 'Padel';
  if (!OBJECTIFS[p.objectif]) p.objectif = 'perte';
  return p;
}

// ----- Poids -----

// Moyenne des pesées des 7 derniers jours (jour donné compris). null si aucune.
function poidsMoyen7j(cleJour = cleDuJour()) {
  const debut = ajouterJours(cleJour, -6);
  const dansLaFenetre = etat.pesees.filter((p) => p.date >= debut && p.date <= cleJour);
  if (dansLaFenetre.length === 0) return null;
  return dansLaFenetre.reduce((total, p) => total + p.kg, 0) / dansLaFenetre.length;
}

// Le poids utilisé pour les calculs : moyenne 7 jours, sinon dernière pesée, sinon le profil
function poidsActuel() {
  const moyenne = poidsMoyen7j();
  if (moyenne !== null) return { kg: moyenne, source: 'moyenne sur 7 jours' };
  const triees = etat.pesees.slice().sort((a, b) => a.date.localeCompare(b.date));
  if (triees.length) return { kg: triees[triees.length - 1].kg, source: 'dernière pesée' };
  return { kg: etat.profil.poids, source: 'poids de départ' };
}

// Vrai si l'objectif a un poids visé
function objectifAvecPoids(profil) {
  return Boolean(OBJECTIFS[profil.objectif] && OBJECTIFS[profil.objectif].poids);
}

// ----- Le plan : calories et macros -----
function calculerPlan(profil, poids) {
  const objectif = OBJECTIFS[profil.objectif];
  const rythme = RYTHMES[profil.rythme] || RYTHMES.normal;
  const tailleM = profil.taille / 100;

  // 1. Métabolisme de base (formule de Mifflin-St Jeor) : ce que le corps brûle au repos
  const base = 10 * poids + 6.25 * profil.taille - 5 * profil.age + (profil.sexe === 'homme' ? 5 : -161);

  // 2. Dépense de la journée : niveau d'activité = travail + sport pratiqué (au plus 1,9)
  const facteurTravail = TRAVAILS[profil.travail].facteur;
  // Sport « Autre » : l'intensité choisie multiplie l'ajout (légère × 0,7, modérée × 1, intense × 1,3)
  const intensite = profil.sport !== '0' && profil.sportNom === 'Autre' ? INTENSITES[profil.intensite] : null;
  const ajoutFrequence = SPORTS[profil.sport].ajout;
  const ajoutSport = ajoutFrequence * (intensite ? intensite.coef : 1);
  const facteur = Math.min(1.9, facteurTravail + ajoutSport);
  const depense = base * facteur;

  // 3. Calories visées selon l'objectif et le rythme
  //    Un déficit ne dépasse jamais 25 % de la dépense, et on ne descend jamais sous le minimum.
  const minimum = MINIMUM_KCAL[profil.sexe];
  let ecart = 0;
  let deficitPlafonne = false;
  let deficitVoulu = 0;
  const plafond = depense * 0.25;
  if (objectif.ajustement === 'deficit') {
    deficitVoulu = (rythme.perte * KCAL_PAR_KG) / 7;
    const deficit = Math.min(deficitVoulu, plafond);
    deficitPlafonne = deficit < deficitVoulu - 1;
    ecart = -deficit;
  } else if (objectif.ajustement === 'surplus') {
    ecart = rythme.surplus;
  } else {
    ecart = objectif.ajustement;
  }
  const auMinimum = depense + ecart < minimum;
  const cible = Math.round(Math.max(minimum, depense + ecart) / 10) * 10;
  const variationParSemaine = ((cible - depense) * 7) / KCAL_PAR_KG; // négatif = perte

  // 4. Macros. Pour une personne en surpoids, on calcule sur un poids « de référence »
  //    (celui d'un IMC de 25), sinon les protéines seraient trop hautes.
  const reference = Math.min(poids, 25 * tailleM * tailleM);
  const proteines = Math.round(objectif.proteines * reference);
  let lipides = Math.round(0.8 * reference);
  let glucides = Math.round((cible - proteines * 4 - lipides * 9) / 4);
  if (glucides < 100) {
    // Pas assez de place pour les glucides : on baisse un peu les lipides (jamais sous 0,6 g/kg)
    lipides = Math.round(Math.max(0.6 * reference, (cible - proteines * 4 - 100 * 4) / 9));
    glucides = Math.max(0, Math.round((cible - proteines * 4 - lipides * 9) / 4));
  }

  // 5. Quand le poids visé serait atteint
  const avecPoids = objectif.poids && profil.poidsVise;
  const ecartPoids = avecPoids ? profil.poidsVise - poids : 0; // négatif = à perdre
  let semaines = 0;
  if (avecPoids && ecartPoids !== 0 && Math.sign(ecartPoids) === Math.sign(variationParSemaine)) {
    semaines = Math.ceil(Math.abs(ecartPoids / variationParSemaine));
  }
  const dateFin = semaines ? ajouterJours(cleDuJour(), semaines * 7) : null;

  // 6. Avertissements de sécurité
  const alertes = [];
  const imcActuel = poids / (tailleM * tailleM);
  if (avecPoids) {
    const imcVise = profil.poidsVise / (tailleM * tailleM);
    const veutPerdre = objectif.ajustement !== 'surplus';
    if (veutPerdre && ecartPoids >= 0) alertes.push('Le poids visé est déjà atteint. Choisis un poids visé plus bas que ton poids actuel.');
    if (!veutPerdre && ecartPoids <= 0) alertes.push('Pour une prise de masse, choisis un poids visé plus haut que ton poids actuel.');
    if (imcVise < 18.5) alertes.push(`Le poids visé correspond à un IMC de ${fmt(imcVise, 1)}, sous le seuil de 18,5. Un poids visé plus haut est plus sûr.`);
    if (veutPerdre && (-ecartPoids > poids * 0.15 || imcActuel >= 35)) alertes.push("Pour une perte de cette ampleur, demande d'abord l'avis d'un médecin.");
  }
  if (deficitPlafonne && cible > minimum) alertes.push('Le rythme est limité pour rester sans danger : le déficit ne dépasse jamais un quart de ta dépense.');
  if (cible === minimum && ecart < 0) alertes.push(`Ton objectif est fixé au minimum de ${fmt(minimum)} kcal. La perte sera plus lente, c'est normal.`);

  return {
    base: Math.round(base),
    depense: Math.round(depense),
    cible, proteines, glucides, lipides,
    variationParSemaine, perteParSemaine: Math.max(0, -variationParSemaine),
    semaines, dateFin, alertes,
    // Le détail, pour l'afficher étape par étape dans le profil
    detail: { poids, facteurTravail, ajoutSport, ajoutFrequence, intensite, facteur, deficitVoulu, plafond, deficitPlafonne,
      ecart, minimum, auMinimum, avantArrondi: Math.max(minimum, depense + ecart), reference, rythme }
  };
}

// Le plan avec le poids du moment
function planDuJour() {
  return calculerPlan(etat.profil, poidsActuel().kg);
}

// ----- Repas -----

// Ce qu'apportent X grammes d'un aliment
function nutriments(aliment, grammes) {
  const f = (grammes || 0) / 100;
  return { kcal: aliment.kcal * f, p: aliment.p * f, g: aliment.g * f, l: aliment.l * f };
}

// Total d'une liste d'aliments, pour le « prévu » ou le « mangé »
function totalAliments(liste, champ) {
  const total = { kcal: 0, p: 0, g: 0, l: 0 };
  liste.forEach((ligne) => {
    const aliment = trouverAliment(ligne.alimentId);
    if (!aliment) return;
    const n = nutriments(aliment, ligne[champ]);
    total.kcal += n.kcal; total.p += n.p; total.g += n.g; total.l += n.l;
  });
  return total;
}

function journalDuJour(cle) {
  const jour = etat.journal[cle] || {};
  REPAS.forEach((r) => { if (!jour[r.id]) jour[r.id] = []; });
  return jour;
}

function totalJour(cle, champ) {
  const jour = journalDuJour(cle);
  return totalAliments(REPAS.flatMap((r) => jour[r.id]), champ);
}
