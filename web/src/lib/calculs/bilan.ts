import type { Donnees, ObjectifId, Pesee } from "@/lib/types";
import { calculerPlan } from "./calories";
import { ajouterJours, ecartEnJours, suiteDeJours } from "./dates";
import { fmt } from "./nombres";
import { poidsActuel, poidsMoyen7j } from "./poids";
import { jourBienNote, totalJour } from "./repas";

/** Moyenne des pesées entre deux dates (null si aucune) */
export function moyennePesees(pesees: Pesee[], debut: string, fin: string): { kg: number; nombre: number } | null {
  const liste = pesees.filter((p) => p.date >= debut && p.date <= fin);
  return liste.length ? { kg: liste.reduce((t, p) => t + p.kg, 0) / liste.length, nombre: liste.length } : null;
}

export function bilanSemaine(d: Donnees, lundi: string, aujourdhui: string) {
  const dimanche = ajouterJours(lundi, 6);
  const fin = dimanche < aujourdhui ? dimanche : aujourdhui; // la semaine en cours s'arrête à aujourd'hui

  // 1. Poids moyen de la semaine, contre la semaine d'avant
  const poids = moyennePesees(d.pesees, lundi, dimanche);
  const poidsAvant = moyennePesees(d.pesees, ajouterJours(lundi, -7), ajouterJours(lundi, -1));
  const variation = poids && poidsAvant ? poids.kg - poidsAvant.kg : null;

  // 2. Les repas : seulement les jours finis, avec au moins 2 repas notés (aujourd'hui n'est pas fini)
  const hier = ajouterJours(aujourdhui, -1);
  const finRepas = dimanche < hier ? dimanche : hier;
  const joursFinis = Math.max(0, ecartEnJours(lundi, finRepas) + 1);
  let joursRemplis = 0;
  let totalKcal = 0;
  for (const j of suiteDeJours(lundi, finRepas)) {
    if (jourBienNote(d, j)) {
      joursRemplis += 1;
      totalKcal += totalJour(d, j, "mange").kcal;
    }
  }

  // 3. L'objectif kcal : calculé comme chaque jour, avec le poids moyen sur 7 jours
  const poidsFin = poidsMoyen7j(d.pesees, fin) ?? poidsActuel(d.profil, d.pesees, aujourdhui).kg;
  const poidsDebut = poidsMoyen7j(d.pesees, ajouterJours(lundi, -1)) ?? poidsFin;
  return {
    lundi, dimanche, fin, joursEcoules: ecartEnJours(lundi, fin) + 1, joursFinis, complete: fin === dimanche,
    poids, poidsAvant, variation, joursRemplis, kcalMoyennes: joursRemplis ? Math.round(totalKcal / joursRemplis) : null,
    plan: calculerPlan(d.profil, poidsFin, aujourdhui), planAvant: calculerPlan(d.profil, poidsDebut, aujourdhui), poidsDebut, poidsFin,
  };
}

export type Bilan = ReturnType<typeof bilanSemaine>;

/** L'ajustement de l'objectif kcal, en une phrase */
export function phraseAjustement(b: Bilan): string {
  const { plan, planAvant } = b;
  const minimum = plan.detail.auMinimum ? ` Il ne descend jamais sous ${fmt(plan.detail.minimum)} kcal.` : "";
  if (plan.choisie) return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : c’est celui que tu as choisi avec le coach.${minimum}`;
  if (plan.source === "whoop") return `Ton objectif est à ${fmt(plan.cible)} kcal par jour : il suit la dépense mesurée par ton Whoop.${minimum}`;
  if (plan.source === "bracelet") return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : il suit la dépense de ton bracelet.${minimum}`;
  if (plan.source === "ajustement") return `Ton objectif reste à ${fmt(plan.cible)} kcal par jour : il suit la dépense ajustée que tu as acceptée.${minimum}`;
  if (Math.abs(plan.cible - planAvant.cible) < 10) {
    return `Ton poids moyen a peu bougé : ton objectif reste à ${fmt(plan.cible)} kcal par jour.${minimum}`;
  }
  const raison = plan.cible < planAvant.cible ? "un corps plus léger dépense un peu moins" : "un corps plus lourd dépense un peu plus";
  return `Ton poids moyen sur 7 jours est passé de ${fmt(b.poidsDebut, 1)} à ${fmt(b.poidsFin, 1)} kg : ton objectif passe de ${fmt(planAvant.cible)} à ${fmt(plan.cible)} kcal par jour, car ${raison}.${minimum}`;
}

/** Le petit message du coach : encourageant, neutre, jamais méchant */
export function messageCoach(b: Bilan, objectif: ObjectifId): string {
  const sens = objectif === "perte" ? -1 : objectif === "masse" ? 1 : 0;
  const v = b.variation;
  if (!b.joursFinis) return "La semaine commence. Note tes repas aujourd’hui : la moyenne apparaîtra dès demain.";
  if (!b.poids && !b.joursRemplis) return "Une semaine sans données, ça arrive. Une pesée le matin et un repas noté suffisent pour repartir.";
  if (b.joursRemplis < Math.ceil(b.joursFinis / 2)) {
    return "Noter tes repas plus souvent rendra tes chiffres plus justes. Même un repas noté à peu près, ça compte.";
  }
  if (v === null) return "Bonne régularité sur tes repas. Ajoute deux ou trois pesées par semaine pour suivre ta tendance.";
  if (sens === 0) {
    return Math.abs(v) < 0.3 ? "Ton poids reste stable : c’est exactement le but. Continue comme ça." : "Ton poids a un peu bougé cette semaine. Rien d’inquiétant : on regarde la tendance sur plusieurs semaines.";
  }
  if (Math.sign(v) === sens && Math.abs(v) >= 0.1) return "La tendance va dans le bon sens. Garde ce rythme, sans forcer.";
  if (Math.abs(v) < 0.1) return "Ton poids moyen est stable cette semaine. C’est normal par moments : la régularité finit par payer.";
  return "Le poids moyen a un peu bougé dans l’autre sens. C’est fréquent (eau, sel, sommeil) : regarde la tendance sur plusieurs semaines.";
}
