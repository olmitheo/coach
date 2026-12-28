import { RESSENTIS, seanceRealisee } from "@/lib/sport/bases";
import { typeDepuisWhoop } from "@/lib/sport/reconnaitre-whoop";
import type { Donnees, LigneWhoop, Seance } from "@/lib/types";
import { ajouterJours, joursDeLaSemaine, jourSemaine, lundiDe, momentLocal } from "./dates";
import { fmt } from "./nombres";
import { poidsMoyen7j } from "./poids";
import { REPAS, totalAliments, totalJour } from "./repas";

// « Ce qu'on remarque » : de simples statistiques, sans IA.
// On compare deux groupes de jours sur une mesure. Un lien ne s'affiche que si chaque groupe a au moins
// 20 jours (8 semaines pour le poids), si l'écart est assez grand ET peu probable par hasard (Welch, |t| ≥ 2).
// Ce sont des observations, jamais des causes certaines, et pas des conseils médicaux.

const LIENS_MIN_JOURS = 20;
const LIENS_MIN_SEMAINES = 8;
const LIENS_MAX = 5;
const EFFORT_INTENSE = 14; // effort Whoop (« strain ») à partir duquel une séance compte comme intense

type Comparaison = { na: number; nb: number; n: number; ma: number | null; mb: number | null; ok: boolean; ecart?: number; t?: number; force?: number; raison?: string };
type Reussie = Comparaison & { ma: number; mb: number };
type Nuit = { minutes: number; apresMinuit: boolean };
export type Lien = { texte: string; n: number; force: number };
export type DetailLien = {
  nom: string; groupes: [string, string]; unite: string; na: number; nb: number; ma: number | null; mb: number | null;
  ecart: number | null; t: number | null; retenu: boolean; raison: string | null;
};

// ----- Statistiques -----
const moyenneDe = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function varianceDe(a: number[]): number {
  const m = moyenneDe(a);
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1);
}
// Compare deux groupes. Renvoie toujours le détail (nombre de jours, moyennes, écart) ;
// ok = true seulement si le lien est assez sûr pour être affiché, sinon « raison » dit pourquoi.
export function comparerGroupes(a: number[], b: number[], ecartMin: number, min = LIENS_MIN_JOURS): Comparaison {
  const ma = a.length ? moyenneDe(a) : null;
  const mb = b.length ? moyenneDe(b) : null;
  const r: Comparaison = { na: a.length, nb: b.length, n: a.length + b.length, ma, mb, ok: false };
  if (ma === null || mb === null) return { ...r, raison: pasAssez(min) };
  const ecart = ma - mb;
  r.ecart = ecart;
  if (a.length < min || b.length < min) return { ...r, raison: pasAssez(min) };
  const va = varianceDe(a);
  const vb = varianceDe(b);
  const erreur = Math.sqrt(va / a.length + vb / b.length);
  r.t = erreur ? ecart / erreur : 0;
  if (Math.abs(ecart) < ecartMin) return { ...r, raison: `écart trop petit (il faut au moins ${String(ecartMin).replace(".", ",")})` };
  if (Math.abs(r.t) < 2) return { ...r, raison: "écart pas assez sûr : il peut venir du hasard" };
  return { ...r, force: Math.abs(ecart) / Math.sqrt((va + vb) / 2 || 1), ok: true };
}
const pasAssez = (min: number) => `pas assez de jours (il en faut ${min} dans chaque groupe)`;

// ----- Mise en forme -----
const pourcent = (x: number) => `${Math.round(x)}\u00a0%`; // espace insécable : « 56 % » jamais coupé
function duree(minutes: number): string {
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}`;
}

// ============================================================
// Les données, jour par jour
// ============================================================
// L'heure locale du coucher (avec le décalage horaire enregistré par Whoop)
function heureDuCoucher(iso: string, decalage: string | null | undefined, fuseau: string): number {
  if (decalage === 'Z') return new Date(iso).getUTCHours(); // « Z » = heure universelle
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(decalage || '');
  if (!m) return momentLocal(new Date(iso), fuseau).heure;
  const minutes = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  return new Date(Date.parse(iso) + minutes * 60000).getUTCHours();
}

function donneesParJour(lignesWhoop: LigneWhoop[], seances: Seance[], fuseau: string) {
  const recup: Record<string, number> = {};    // jour -> score de récupération du matin
  const sommeil: Record<string, Nuit> = {};  // jour (réveil) -> { minutes, apresMinuit }
  const padel = new Set<string>();
  const intense = new Set<string>();
  lignesWhoop.forEach(({ type, jour, donnees: d }) => {
    if (type === 'recuperation' && d.etat === 'SCORED' && !d.calibrage && typeof d.score === 'number') recup[jour] = d.score;
    if (type === 'sommeil' && d.etat === 'SCORED' && !d.sieste && d.minutes && d.minutes > 120 && (!sommeil[jour] || d.minutes > sommeil[jour].minutes)) {
      const h = heureDuCoucher(d.debut ?? "", d.decalage, fuseau);
      sommeil[jour] = { minutes: d.minutes, apresMinuit: h < 12 };
    }
    if (type === 'seance' && (d.minutes || 0) >= 10) {
      if (typeDepuisWhoop(d.sport) === 'padel') padel.add(jour);
      else if ((d.effort || 0) >= EFFORT_INTENSE) intense.add(jour);
    }
  });
  // Les séances notées dans l'appli (padel, ou ressenti « dur »)
  seances.filter(seanceRealisee).forEach((s) => {
    if (s.type === 'padel') padel.add(s.date);
    else if (s.ressenti === 'difficile') intense.add(s.date);
  });
  return { recup, sommeil, padel, intense };
}

// ============================================================
// Les liens cherchés
// ============================================================
// Renvoie { liste : les liens affichés, details : TOUS les calculs, même ceux qui ne passent pas }
export function calculerLiens(d: Donnees & { seances: Seance[] }, lignesWhoop: LigneWhoop[], aujourdhui: string, fuseau: string): { liste: Lien[]; details: DetailLien[] } {
  const { recup, sommeil, padel, intense } = donneesParJour(lignesWhoop, d.seances, fuseau);
  const liste: Lien[] = [];
  const details: DetailLien[] = [];
  // nom du lien, noms des deux groupes, unité de l'écart, résultat, phrase si le lien est retenu
  const ajouter = (nom: string, groupes: [string, string], unite: string, r: Comparaison, texte: (r: Reussie) => string) => {
    details.push({
      nom, groupes, unite, na: r.na, nb: r.nb,
      ma: r.ma === null ? null : Math.round(r.ma * 10) / 10, mb: r.mb === null ? null : Math.round(r.mb * 10) / 10,
      ecart: r.ecart === undefined ? null : Math.round(r.ecart * 10) / 10, t: r.t === undefined ? null : Math.round(r.t * 10) / 10,
      retenu: r.ok, raison: r.ok ? null : r.raison ?? null
    });
    if (r.ok) liste.push({ texte: texte(r as Reussie), n: r.n, force: Math.round((r.force ?? 0) * 100) / 100 });
  };

  // 1. Heure de coucher -> récup du lendemain
  const avant: number[] = [];
  const apres: number[] = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.apresMinuit ? apres : avant).push(recup[j]); });
  ajouter('Coucher → récup du lendemain', ['avant minuit', 'après minuit'], 'points de récup', comparerGroupes(avant, apres, 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} quand tu te couches avant minuit, contre ${pourcent(r.mb)} après (sur ${r.n} nuits).`);

  // 2. Durée de sommeil -> récup du lendemain
  const longues: number[] = [];
  const courtes: number[] = [];
  Object.entries(sommeil).forEach(([j, s]) => { if (recup[j] !== undefined) (s.minutes >= 420 ? longues : courtes).push(recup[j]); });
  ajouter('Durée de sommeil → récup', ['7 h ou plus', 'moins de 7 h'], 'points de récup', comparerGroupes(longues, courtes, 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} après une nuit de 7 h ou plus, contre ${pourcent(r.mb)} après une nuit plus courte (sur ${r.n} nuits).`);

  // 3. Padel ou séance intense la veille -> récup et sommeil du lendemain
  const lendemain = (ensemble: Set<string>, mesure: Record<string, number | Nuit>): [number[], number[]] => {
    const oui: number[] = [];
    const non: number[] = [];
    Object.entries(mesure).forEach(([j, v]) => {
      const veille = ajouterJours(j, -1);
      const valeur = typeof v === 'number' ? v : v.minutes;
      if (ensemble.has(veille)) oui.push(valeur);
      else if (!padel.has(veille) && !intense.has(veille)) non.push(valeur); // « les autres jours » : ni padel ni séance intense
    });
    return [oui, non];
  };
  const sansIntense = 'veille sans padel ni séance intense';
  ajouter('Padel → récup du lendemain', ['lendemain de padel', sansIntense], 'points de récup', comparerGroupes(...lendemain(padel, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’un padel, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter('Padel → sommeil', ['nuit après un padel', sansIntense], 'minutes de sommeil', comparerGroupes(...lendemain(padel, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après un padel, contre ${duree(r.mb)} les nuits sans séance intense la veille (sur ${r.n} nuits).`);
  ajouter('Séance intense → récup du lendemain', ['lendemain de séance intense', sansIntense], 'points de récup', comparerGroupes(...lendemain(intense, recup), 8), (r) =>
    `On remarque que ta récup est en moyenne de ${pourcent(r.ma)} le lendemain d’une séance intense, contre ${pourcent(r.mb)} les jours sans séance intense la veille (sur ${r.n} jours).`);
  ajouter('Séance intense → sommeil', ['nuit après une séance intense', sansIntense], 'minutes de sommeil', comparerGroupes(...lendemain(intense, sommeil), 20), (r) =>
    `On remarque que tu dors en moyenne ${duree(r.ma)} la nuit après une séance intense, contre ${duree(r.mb)} les autres nuits (sur ${r.n} nuits).`);

  // 4. Récup du matin -> ressenti de la séance du jour (part des séances jugées « dures »)
  const verte: number[] = [];
  const basse: number[] = [];
  d.seances.filter((s) => seanceRealisee(s) && s.ressenti && s.ressenti in RESSENTIS && recup[s.date] !== undefined)
    .forEach((s) => (recup[s.date] >= 67 ? verte : basse).push(s.ressenti === 'difficile' ? 100 : 0));
  ajouter('Récup du matin → ressenti « dur »', ['récup sous 67 %', 'récup 67 % ou plus'], 'points de % « dur »', comparerGroupes(basse, verte, 15), (r) =>
    `On remarque que tu trouves ta séance « dure » ${pourcent(r.ma)} du temps quand ta récup du matin est sous 67 %, contre ${pourcent(r.mb)} quand elle est à 67 % ou plus (sur ${r.n} séances).`);

  // 5. Calories du dîner -> sommeil de la nuit (coupure à la médiane des dîners notés)
  const diners = Object.keys(d.journal).map((j) => {
    const repas = d.journal[j].diner || [];
    const s = sommeil[ajouterJours(j, 1)];
    return repas.length && s ? { kcal: totalAliments(repas, 'mange', d.aliments).kcal, minutes: s.minutes } : null;
  }).filter((x) => x !== null);
  const triesD = diners.map((x) => x.kcal).sort((a, b) => a - b);
  const seuilD = triesD.length ? Math.round(triesD[Math.floor(triesD.length / 2)] / 100) * 100 : 0;
  ajouter('Calories du dîner → sommeil', [`dîner de plus de ${fmt(seuilD)} kcal`, 'dîner plus léger'], 'minutes de sommeil',
    comparerGroupes(diners.filter((x) => x.kcal > seuilD).map((x) => x.minutes), diners.filter((x) => x.kcal <= seuilD).map((x) => x.minutes), 20), (r) =>
      `On remarque que tu dors en moyenne ${duree(r.ma)} après un dîner de plus de ${fmt(seuilD)} kcal, contre ${duree(r.mb)} après un dîner plus léger (sur ${r.n} nuits).`);

  // 6. Kcal moyennes de la semaine -> évolution du poids moyen (coupure à la médiane des semaines)
  const semaines: { kcal: number; variation: number }[] = [];
  for (let lundi = lundiDe(ajouterJours(aujourdhui, -7)); lundi >= ajouterJours(aujourdhui, -400); lundi = ajouterJours(lundi, -7)) {
    const jours = joursDeLaSemaine(lundi);
    const notes = jours.filter((j) => REPAS.filter((r) => (d.journal[j]?.[r.id] || []).length).length >= 2);
    const debut = poidsMoyen7j(d.pesees, ajouterJours(lundi, -1));
    const fin = poidsMoyen7j(d.pesees, ajouterJours(lundi, 6));
    if (notes.length >= 5 && debut !== null && fin !== null) {
      semaines.push({ kcal: moyenneDe(notes.map((j) => totalJour(d, j, 'mange').kcal)), variation: fin - debut });
    }
  }
  const triesS = semaines.map((x) => x.kcal).sort((a, b) => a - b);
  const seuilS = triesS.length ? Math.round(triesS[Math.floor(triesS.length / 2)] / 100) * 100 : 0;
  const signe = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x), 1)} kg`;
  ajouter('Kcal de la semaine → poids', [`${fmt(seuilS)} kcal/jour ou moins`, 'au-dessus'], 'kg par semaine',
    comparerGroupes(semaines.filter((x) => x.kcal <= seuilS).map((x) => x.variation), semaines.filter((x) => x.kcal > seuilS).map((x) => x.variation), 0.2, LIENS_MIN_SEMAINES), (r) =>
      `On remarque que ton poids moyen évolue de ${signe(r.ma)} par semaine quand tu manges en moyenne ${fmt(seuilS)} kcal par jour ou moins, contre ${signe(r.mb)} au-dessus (sur ${r.n} semaines).`);

  return { liste: liste.sort((a, b) => b.force - a.force).slice(0, LIENS_MAX), details };
}

/** Le calcul se fait une fois par semaine : le dimanche, après 7 jours, ou quand l'historique Whoop arrive */
export function liensARefaire(liens: { date?: string; historique?: string | null } | null | undefined, whoopHistorique: string | null | undefined, aujourdhui: string): boolean {
  const dernier = liens?.date;
  if (!dernier) return true;
  if (whoopHistorique && liens.historique !== whoopHistorique) return true;
  return (jourSemaine(aujourdhui) === 6 && dernier !== aujourdhui) || dernier <= ajouterJours(aujourdhui, -7);
}
