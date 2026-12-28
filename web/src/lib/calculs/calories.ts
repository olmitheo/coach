import type { Donnees, DepenseWhoop, KcalDatees, Profil } from "@/lib/types";
import { ajouterJours, ecartEnJours } from "./dates";
import { modeCalories, type ModeCalories } from "./etapes";
import { fmt } from "./nombres";
import { poidsActuel, poidsViseAtteint } from "./poids";
import { AGE_DEFICIT, INTENSITES, KCAL_PAR_KG, MINIMUM_KCAL, OBJECTIFS, RYTHMES, SPORTS, TRAVAILS } from "./reglages";

const JOURS_VALIDITE_WHOOP = 14;

/** La dépense Whoop, ou null si Whoop n'a plus rien envoyé depuis 14 jours */
export function depenseWhoopValable(profil: Profil, aujourdhui: string): DepenseWhoop | null {
  const d = profil.depenseWhoop;
  if (!d) return null;
  const derniere = d.derniere || d.maj || d.depuis;
  return !derniere || ecartEnJours(derniere, aujourdhui) <= JOURS_VALIDITE_WHOOP ? d : null;
}

export type SourceDepense = "formule" | "bracelet" | "whoop" | "ajustement";

/** Ce que le corps dépense par jour selon la formule de Mifflin-St Jeor et le niveau d'activité */
function depenseParFormule(profil: Profil, poids: number) {
  const base = 10 * poids + 6.25 * profil.taille - 5 * profil.age + (profil.sexe === "homme" ? 5 : -161);
  const facteurTravail = TRAVAILS[profil.travail].facteur;
  const intensite = profil.sport !== "0" && profil.sportNom === "Autre" ? (profil.intensite ? INTENSITES[profil.intensite] : undefined) : null;
  const ajoutFrequence = SPORTS[profil.sport].ajout;
  const ajoutSport = ajoutFrequence * (intensite ? intensite.coef : 1);
  const facteur = Math.min(1.9, facteurTravail + ajoutSport);
  return { base, facteurTravail, intensite, ajoutFrequence, ajoutSport, facteur, depenseFormule: base * facteur };
}

/**
 * La dépense utilisée : l'ajustement accepté, sinon Whoop (mesurée), sinon le bracelet, sinon la formule.
 * Un ajustement accepté avant la connexion de Whoop ne compte plus : la mesure le remplace.
 */
function choisirDepense(profil: Profil, depenseFormule: number, aujourdhui: string): { source: SourceDepense; depense: number } {
  const whoop = depenseWhoopValable(profil, aujourdhui);
  const ajustee = profil.depenseAjustee;
  if (ajustee && (!whoop || ajustee.date >= whoop.depuis)) return { source: "ajustement", depense: ajustee.kcal };
  if (whoop) return { source: "whoop", depense: whoop.kcal };
  if (profil.depenseBracelet) return { source: "bracelet", depense: profil.depenseBracelet };
  return { source: "formule", depense: depenseFormule };
}

/** Protéines, glucides et lipides, sur un poids « de référence » (IMC de 25 au plus) */
function calculerMacros(cible: number, reference: number, proteinesParKg: number) {
  const proteines = Math.round(proteinesParKg * reference);
  let lipides = Math.round(0.8 * reference);
  let glucides = Math.round((cible - proteines * 4 - lipides * 9) / 4);
  if (glucides < 100) {
    // Pas assez de place pour les glucides : on baisse un peu les lipides (jamais sous 0,6 g/kg)
    lipides = Math.round(Math.max(0.6 * reference, (cible - proteines * 4 - 100 * 4) / 9));
    glucides = Math.max(0, Math.round((cible - proteines * 4 - lipides * 9) / 4));
  }
  return { proteines, glucides, lipides };
}

/** Calories, macros, durée estimée et avertissements */
export function calculerPlan(profil: Profil, poids: number, aujourdhui: string) {
  const objectif = OBJECTIFS[profil.objectif];
  const rythme = RYTHMES[profil.rythme] || RYTHMES.normal;
  const tailleM = profil.taille / 100;

  const f = depenseParFormule(profil, poids);
  const { source, depense } = choisirDepense(profil, f.depenseFormule, aujourdhui);

  // L'écart voulu selon l'objectif et le rythme
  const minimum = MINIMUM_KCAL[profil.sexe];
  let ecart: number;
  if (objectif.ajustement === "deficit") ecart = -rythme.deficit;
  else if (objectif.ajustement === "surplus") ecart = rythme.surplus;
  else ecart = objectif.ajustement;

  // Pause, maintien entre deux phases ou poids visé atteint : on mange à sa dépense
  let mode: ModeCalories = modeCalories(profil, aujourdhui);
  if (mode === "normal" && poidsViseAtteint(profil, poids)) mode = "atteint";
  if (mode !== "normal") ecart = 0;
  // Un objectif choisi avec le coach remplace le calcul (jamais sous le minimum, et pas pendant une pause)
  const choisie: KcalDatees | null = mode === "normal" && profil.cibleChoisie ? profil.cibleChoisie : null;
  if (choisie) ecart = choisie.kcal - depense;
  // Avant 18 ans : jamais de déficit, le corps grandit encore
  const sansDeficit = profil.age < AGE_DEFICIT && ecart < 0;
  if (sansDeficit) ecart = 0;

  const auMinimum = depense + ecart < minimum;
  const avantArrondi = Math.max(minimum, depense + ecart);
  const cible = Math.round(avantArrondi / 10) * 10;
  const variationParSemaine = ((cible - depense) * 7) / KCAL_PAR_KG; // négatif = perte

  const reference = Math.min(poids, 25 * tailleM * tailleM);
  const macros = calculerMacros(cible, reference, objectif.proteines);

  // Quand le poids visé serait atteint
  const poidsVise = objectif.poids && profil.poidsVise ? profil.poidsVise : null;
  const ecartPoids = poidsVise ? poidsVise - poids : 0; // négatif = à perdre
  let semaines = 0;
  if (poidsVise && ecartPoids !== 0 && Math.sign(ecartPoids) === Math.sign(variationParSemaine)) {
    semaines = Math.ceil(Math.abs(ecartPoids / variationParSemaine));
  }

  // Avertissements de sécurité
  const alertes: string[] = [];
  if (sansDeficit) alertes.push("Avant 18 ans, l’appli ne propose pas de déficit de calories : ton objectif est de manger à ta dépense. Pour perdre du poids, parles-en avec un médecin.");
  if (poidsVise) {
    const imcActuel = poids / (tailleM * tailleM);
    const imcVise = poidsVise / (tailleM * tailleM);
    const veutPerdre = objectif.ajustement !== "surplus";
    if (veutPerdre && ecartPoids >= 0) alertes.push("Le poids visé est déjà atteint. Choisis un poids visé plus bas que ton poids actuel.");
    if (!veutPerdre && ecartPoids <= 0) alertes.push("Pour une prise de masse, choisis un poids visé plus haut que ton poids actuel.");
    if (imcVise < 18.5) alertes.push(`Le poids visé correspond à un IMC de ${fmt(imcVise, 1)}, sous le seuil de 18,5. Un poids visé plus haut est plus sûr.`);
    if (veutPerdre && (-ecartPoids > poids * 0.15 || imcActuel >= 35)) alertes.push("Pour une perte de cette ampleur, demande d'abord l'avis d'un médecin.");
  }
  if (auMinimum) {
    const voulu = Math.round((depense + ecart) / 10) * 10;
    alertes.push(objectif.ajustement === "deficit"
      ? `Avec le rythme ${rythme.nom.toLowerCase()}, ton objectif serait de ${fmt(voulu)} kcal : il est remonté au minimum sûr de ${fmt(minimum)} kcal. La perte sera plus lente.`
      : `Ton objectif serait de ${fmt(voulu)} kcal : il est remonté au minimum sûr de ${fmt(minimum)} kcal.`);
  }

  return {
    base: Math.round(f.base),
    depense: Math.round(depense),
    depenseFormule: Math.round(f.depenseFormule),
    source, modeCalories: mode, choisie,
    cible, ...macros,
    variationParSemaine, perteParSemaine: Math.max(0, -variationParSemaine),
    semaines, dateFin: semaines ? ajouterJours(aujourdhui, semaines * 7) : null, alertes,
    // Le détail, pour l'afficher étape par étape dans le profil
    detail: {
      poids, facteurTravail: f.facteurTravail, ajoutSport: f.ajoutSport, ajoutFrequence: f.ajoutFrequence,
      intensite: f.intensite, facteur: f.facteur, ecart, sansDeficit, minimum, auMinimum, avantArrondi, reference, rythme,
    },
  };
}

export type Plan = ReturnType<typeof calculerPlan>;

/** Le plan avec le poids du moment */
export function planDuJour(d: Pick<Donnees, "profil" | "pesees">, aujourdhui: string): Plan {
  return calculerPlan(d.profil, poidsActuel(d.profil, d.pesees, aujourdhui).kg, aujourdhui);
}

/** Les limites d'un objectif de calories choisi : jamais sous le minimum, ni trop loin de la dépense */
export function bornesKcal(depense: number, profil: Profil): { min: number; max: number } {
  const minimum = MINIMUM_KCAL[profil.sexe];
  const deficit = profil.age < AGE_DEFICIT ? 0 : 750;
  return {
    min: Math.max(minimum, Math.ceil((depense - deficit) / 10) * 10),
    max: Math.max(minimum, Math.floor((depense + 500) / 10) * 10),
  };
}
