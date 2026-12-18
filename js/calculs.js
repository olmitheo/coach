// ============================================================
// calculs.js : les calories, les macros, le poids moyen
// ============================================================

const ACTIVITES = {
  sedentaire: { nom: 'Sédentaire', detail: 'Travail assis, peu de marche', facteur: 1.2 },
  legere: { nom: 'Légère', detail: '1 à 3 séances par semaine', facteur: 1.375 },
  moderee: { nom: 'Modérée', detail: '3 à 5 séances par semaine', facteur: 1.55 },
  elevee: { nom: 'Élevée', detail: '6 à 7 séances ou métier physique', facteur: 1.725 }
};

const KCAL_PAR_KG = 7700;        // environ 7 700 kcal pour 1 kg de graisse
const DEFICIT_VISE = 550;        // environ 0,5 kg perdu par semaine
const MINIMUM_KCAL = { homme: 1500, femme: 1200 }; // jamais en dessous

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

// ----- Le plan : calories et macros -----
function calculerPlan(profil, poids) {
  const tailleM = profil.taille / 100;

  // 1. Métabolisme de base (formule de Mifflin-St Jeor) : ce que le corps brûle au repos
  const base = 10 * poids + 6.25 * profil.taille - 5 * profil.age + (profil.sexe === 'homme' ? 5 : -161);

  // 2. Dépense de la journée, selon l'activité
  const depense = base * ACTIVITES[profil.activite].facteur;

  // 3. Objectif : un déficit modéré, jamais plus de 25 % de la dépense, jamais sous le minimum
  const minimum = MINIMUM_KCAL[profil.sexe];
  const deficit = Math.min(DEFICIT_VISE, depense * 0.25);
  const cible = Math.round(Math.max(minimum, depense - deficit) / 10) * 10;
  const perteParSemaine = Math.max(0, ((depense - cible) * 7) / KCAL_PAR_KG);

  // 4. Macros. Pour une personne en surpoids, on calcule sur un poids « de référence »
  //    (celui d'un IMC de 25), sinon les protéines seraient trop hautes.
  const reference = Math.min(poids, 25 * tailleM * tailleM);
  const proteines = Math.round(1.8 * reference);
  let lipides = Math.round(0.8 * reference);
  let glucides = Math.round((cible - proteines * 4 - lipides * 9) / 4);
  if (glucides < 100) {
    // Pas assez de place pour les glucides : on baisse un peu les lipides (jamais sous 0,6 g/kg)
    lipides = Math.round(Math.max(0.6 * reference, (cible - proteines * 4 - 100 * 4) / 9));
    glucides = Math.max(0, Math.round((cible - proteines * 4 - lipides * 9) / 4));
  }

  // 5. Quand l'objectif serait atteint
  const aPerdre = poids - profil.poidsVise;
  const semaines = aPerdre > 0 && perteParSemaine > 0 ? Math.ceil(aPerdre / perteParSemaine) : 0;
  const dateFin = semaines ? ajouterJours(cleDuJour(), semaines * 7) : null;

  // 6. Avertissements de sécurité
  const alertes = [];
  const imcActuel = poids / (tailleM * tailleM);
  const imcVise = profil.poidsVise / (tailleM * tailleM);
  if (aPerdre <= 0) {
    alertes.push('Le poids visé est déjà atteint. Choisis un poids visé plus bas que ton poids actuel.');
  }
  if (imcVise < 18.5) {
    alertes.push(`Le poids visé correspond à un IMC de ${fmt(imcVise, 1)}, sous le seuil de 18,5. Un poids visé plus haut est plus sûr.`);
  }
  if (aPerdre > poids * 0.15 || imcActuel >= 35) {
    alertes.push("Pour une perte de cette ampleur, demande d'abord l'avis d'un médecin.");
  }
  if (cible === minimum) {
    alertes.push(`Ton objectif est fixé au minimum de ${fmt(minimum)} kcal. La perte sera plus lente, c'est normal.`);
  }

  return {
    base: Math.round(base),
    depense: Math.round(depense),
    cible, proteines, glucides, lipides,
    perteParSemaine, semaines, dateFin, alertes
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
