import type { Profil } from "@/lib/types";
import { depenseWhoopValable, type Plan, type SourceDepense } from "./calories";
import { dateCourte } from "./dates";
import type { OrigineDepense } from "./installation";
import { fmt } from "./nombres";
import { OBJECTIFS, SPORTS, TRAVAILS } from "./reglages";

// Le calcul expliqué, étape par étape, avec les vrais chiffres. Des textes seulement : l'écran les met en forme.

export type LigneCalcul =
  | { genre: "rubrique"; texte: string }
  | { genre: "etape"; titre: string; calcul: string; resultat?: string }
  | { genre: "note"; texte: string };

export const NOMS_SOURCE: Record<SourceDepense, string> = { formule: "Formule", bracelet: "Bracelet", whoop: "Whoop", ajustement: "Ajustement" };

/** Un point à la fin, sauf s'il y est déjà (« 27 déc. ») */
const phrase = (texte: string) => (texte.endsWith(".") ? texte : `${texte}.`);

/** D'où vient la dépense, en une phrase */
export function phraseOrigine(o: OrigineDepense): string {
  const comparer = `La formule donnerait ${fmt(o.formule)} kcal.`;
  switch (o.source) {
    case "formule": return "Estimée avec ton poids, ta taille, ton âge, ton travail et ton sport.";
    case "bracelet": return `La moyenne que tu as indiquée. ${comparer}`;
    case "whoop": return `${phrase(`La moyenne de tes ${o.jours} dernières journées complètes${o.date ? `, jusqu’au ${dateCourte(o.date)}` : ""}`)} ${comparer}`;
    case "ajustement": return `${phrase(`Calculée avec tes repas notés et ton poids${o.date ? `, acceptée le ${dateCourte(o.date)}` : ""}`)} ${comparer}`;
  }
}

export function texteRythme(variation: number): string {
  return Math.abs(variation) < 0.05 ? "Poids stable" : `${variation < 0 ? "−" : "+"}${fmt(Math.abs(variation), 1)} kg par semaine`;
}

export function dateAvecAnnee(cle: string): string {
  return `${dateCourte(cle)} ${cle.slice(0, 4)}`;
}

const k = (x: number) => `${fmt(Math.round(x))} kcal`;

function lignesDepense(profil: Profil, plan: Plan, aujourdhui: string): LigneCalcul[] {
  const d = plan.detail;
  const comparer: LigneCalcul = { genre: "note", texte: `Pour comparer, la formule donnerait ${k(plan.depenseFormule)}.` };
  const rubrique = (texte: string): LigneCalcul => ({ genre: "rubrique", texte: `1. Dépense de la journée : ${texte}` });

  if (plan.source === "whoop") return [
    rubrique("mesurée par ton Whoop"),
    { genre: "etape", titre: `Moyenne de tes ${profil.depenseWhoop?.jours} dernières journées complètes`, calcul: "utilisée à la place de la formule", resultat: k(plan.depense) },
    comparer,
  ];
  if (plan.source === "bracelet") return [
    rubrique("ton bracelet"),
    { genre: "etape", titre: "Dépense moyenne indiquée", calcul: "utilisée à la place de la formule", resultat: k(plan.depense) },
    comparer,
  ];
  if (plan.source === "ajustement" && profil.depenseAjustee) {
    const whoop = depenseWhoopValable(profil, aujourdhui);
    return [
      rubrique("ajustée selon tes résultats"),
      { genre: "etape", titre: `Ajustement accepté le ${dateCourte(profil.depenseAjustee.date)}`, calcul: "calculé à partir de tes repas notés et de ton poids moyen", resultat: k(plan.depense) },
      { genre: "note", texte: `Pour comparer, ${whoop ? `ton Whoop mesure ${k(whoop.kcal)}` : profil.depenseBracelet ? `ton bracelet indique ${k(profil.depenseBracelet)}` : `la formule donnerait ${k(plan.depenseFormule)}`}.` },
    ];
  }
  const sport = d.intensite
    ? `${fmt(d.ajoutFrequence, 3)} (${SPORTS[profil.sport].nom}) × ${fmt(d.intensite.coef, 1)} (intensité ${d.intensite.nom.toLowerCase()})`
    : `${fmt(d.ajoutSport, 3)} (${profil.sport === "0" ? "pas de sport" : SPORTS[profil.sport].nom})`;
  return [
    rubrique("formule"),
    { genre: "etape", titre: "Métabolisme de base (formule de Mifflin-St Jeor)", calcul: `10 × ${fmt(d.poids, 1)} kg + 6,25 × ${profil.taille} cm − 5 × ${profil.age} ans ${profil.sexe === "homme" ? "+ 5" : "− 161"}`, resultat: k(plan.base) },
    { genre: "etape", titre: "Niveau d’activité : travail + sport (au plus 1,9)", calcul: `${fmt(d.facteurTravail, 2)} (${TRAVAILS[profil.travail].nom.toLowerCase()}) + ${sport}`, resultat: fmt(d.facteur, 3) },
    { genre: "etape", titre: "Dépense selon la formule", calcul: `${k(plan.base)} × ${fmt(d.facteur, 3)}`, resultat: k(plan.depenseFormule) },
  ];
}

function ligneEcart(profil: Profil, plan: Plan): LigneCalcul {
  const d = plan.detail;
  const objectif = OBJECTIFS[profil.objectif];
  const etape = (titre: string, calcul: string): LigneCalcul => ({ genre: "etape", titre, calcul });
  if (plan.modeCalories !== "normal") {
    const pourquoi = plan.modeCalories === "pause" ? "pendant ta pause" : plan.modeCalories === "atteint" ? "car ton poids visé est atteint" : "entre deux phases";
    return etape(`2. Maintien ${pourquoi}`, "aucun déficit : tu manges à ta dépense");
  }
  if (d.sansDeficit) return etape("2. Maintien : pas de déficit avant 18 ans", "tu manges à ta dépense");
  if (plan.choisie) return etape("2. Objectif choisi avec le coach", `${d.ecart < 0 ? "−" : "+"}${k(Math.abs(d.ecart))} par rapport à ta dépense`);
  if (objectif.ajustement === "deficit") return etape(`2. Déficit, rythme ${d.rythme.nom.toLowerCase()}`, `−${k(-d.ecart)} par jour`);
  if (objectif.ajustement === "surplus") return etape(`2. Surplus, rythme ${d.rythme.nom.toLowerCase()}`, `+${k(d.ecart)} par jour`);
  return etape(`2. Ajustement pour « ${objectif.nom} »`, d.ecart ? `${d.ecart > 0 ? "+" : "−"}${k(Math.abs(d.ecart))} par jour` : "aucun (on mange ce que l’on dépense)");
}

export function detailCalcul(profil: Profil, plan: Plan, aujourdhui: string): LigneCalcul[] {
  const d = plan.detail;
  const signe = d.ecart < 0 ? "−" : "+";
  const personne = profil.sexe === "homme" ? "un homme" : "une femme";
  const variation = plan.variationParSemaine;
  const reference = `0,8 g × ${fmt(d.reference, 1)} kg`;
  return [
    ...lignesDepense(profil, plan, aujourdhui),
    ligneEcart(profil, plan),
    {
      genre: "etape", titre: "3. Objectif par jour", resultat: k(plan.cible),
      calcul: d.auMinimum
        ? `${k(plan.depense)} ${signe} ${k(Math.abs(d.ecart))} serait sous le minimum sûr (${k(d.minimum)} pour ${personne}), donc`
        : `${k(plan.depense)}${d.ecart ? ` ${signe} ${k(Math.abs(d.ecart))}` : ""}, arrondi à 10`,
    },
    ...(d.auMinimum ? [] : [{ genre: "note" as const, texte: `Minimum sûr : jamais moins de ${k(d.minimum)} pour ${personne}.` }]),
    {
      genre: "etape", titre: "4. Variation de poids estimée", calcul: `(${fmt(plan.cible)} − ${fmt(plan.depense)}) × 7 jours ÷ 7 700 kcal`,
      resultat: Math.abs(variation) < 0.05 ? "poids stable" : `${variation < 0 ? "perte" : "prise"} d’environ ${fmt(Math.abs(variation), 2)} kg par semaine`,
    },
    { genre: "rubrique", texte: "5. Répartition" },
    {
      genre: "etape", titre: "Protéines", resultat: `${plan.proteines} g`,
      calcul: `${fmt(OBJECTIFS[profil.objectif].proteines, 1)} g × ${fmt(d.reference, 1)} kg${d.reference < d.poids - 0.05 ? " (poids de référence : celui d’un IMC de 25)" : ""}`,
    },
    {
      genre: "etape", titre: "Lipides", resultat: `${plan.lipides} g`,
      calcul: plan.lipides === Math.round(0.8 * d.reference) ? reference : `${reference}, baissé (jamais sous 0,6 g par kg) pour garder au moins 100 g de glucides`,
    },
    { genre: "etape", titre: "Glucides : le reste des calories", calcul: `(${fmt(plan.cible)} − ${plan.proteines} × 4 − ${plan.lipides} × 9) ÷ 4`, resultat: `${plan.glucides} g` },
    { genre: "note", texte: "1 g de protéines ou de glucides = 4 kcal, 1 g de lipides = 9 kcal. 1 kg de graisse ≈ 7 700 kcal." },
  ];
}
