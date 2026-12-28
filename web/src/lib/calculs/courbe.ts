import type { Pesee, Profil } from "@/lib/types";
import { ajouterJours, dateCourte, ecartEnJours, suiteDeJours } from "./dates";
import { fmt } from "./nombres";
import { objectifAvecPoids, poidsActuel, poidsMoyen7j } from "./poids";

// La courbe du poids : points = pesées, trait = moyenne sur 7 jours, pointillés = poids visé.
// Des positions et des textes seulement : le composant les dessine.

export type Taille = { largeur: number; hauteur: number };
const GAUCHE = 36, DROITE = 4, HAUT = 10, BAS = 26;
const pos = (n: number) => Number(n.toFixed(1));

export function tracerCourbe(d: { profil: Profil; pesees: Pesee[] }, debut: string, fin: string, { largeur, hauteur }: Taille) {
  const pesees = d.pesees.filter((p) => p.date >= debut && p.date <= fin);
  const nbJours = ecartEnJours(debut, fin);
  const moyennes = suiteDeJours(debut, fin).map((date) => ({ date, kg: poidsMoyen7j(d.pesees, date) }));

  // Sans pesée, le cadre est dessiné autour du poids actuel. Le poids visé est toujours visible.
  const valeurs = [...pesees, ...moyennes].map((p) => p.kg).filter((kg) => kg !== null);
  if (!valeurs.length) valeurs.push(poidsActuel(d.profil, d.pesees, fin).kg);
  const vise = (objectifAvecPoids(d.profil) && d.profil.poidsVise) || null;
  if (vise) valeurs.push(vise);
  const marge = Math.max(0.3, (Math.max(...valeurs) - Math.min(...valeurs)) * 0.1);
  const min = Math.min(...valeurs) - marge;
  const max = Math.max(...valeurs) + marge;

  const x = (date: string) => pos(GAUCHE + (nbJours ? ecartEnJours(debut, date) / nbJours : 0.5) * (largeur - GAUCHE - DROITE));
  const y = (kg: number) => pos(HAUT + ((max - kg) / (max - min)) * (hauteur - HAUT - BAS));

  // Le trait est coupé là où il manque des pesées
  const chemin = moyennes.map((m, i) => (m.kg === null ? "" : `${i && moyennes[i - 1].kg !== null ? "L" : "M"}${x(m.date)} ${y(m.kg)}`)).filter(Boolean).join(" ");
  const derniere = moyennes[nbJours].kg;
  return {
    gauche: GAUCHE,
    reperes: [max - marge, (max + min) / 2, min + marge].map((kg) => ({ y: y(kg), texte: fmt(kg, 1) })),
    points: pesees.map((p) => ({ date: p.date, x: x(p.date), y: y(p.kg) })),
    rayon: nbJours > 91 ? 1.5 : 2.5,
    chemin,
    vise: vise ? { y: y(vise), texte: `Objectif ${fmt(vise, 1)} kg` } : null,
    description: `Courbe du poids du ${dateCourte(debut)} au ${dateCourte(fin)} : ${pesees.length} pesées${derniere !== null ? `, moyenne actuelle ${fmt(derniere, 1)} kg` : ""}.`,
  };
}

/** « −1,2 kg depuis le 3 déc. » : la première moyenne de la période contre celle d'aujourd'hui */
export function evolutionPoids(pesees: Pesee[], debut: string, aujourdhui: string): string {
  const moyenne = poidsMoyen7j(pesees, aujourdhui);
  if (moyenne === null) return "";
  for (const jour of suiteDeJours(debut, ajouterJours(aujourdhui, -1))) {
    const avant = poidsMoyen7j(pesees, jour);
    if (avant === null) continue;
    const ecart = moyenne - avant;
    return `${ecart > 0.05 ? "+" : ecart < -0.05 ? "−" : ""}${fmt(Math.abs(ecart), 1)} kg depuis le ${dateCourte(jour)}`;
  }
  return "";
}
