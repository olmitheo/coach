import { fmt, lireNombre } from "@/lib/calculs/nombres";
import type { DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { DonneesSport, NiveauSport, Profil, ReferenceMuscu, ReglagesSport } from "@/lib/types";
import { lireAllure, lireDuree, texteAllure, texteDuree, unRM } from "./bases";
import { EXERCICES, LIEUX, lieuxDisponibles } from "./exercices";
import { preferencesSport, TYPES_PREF } from "./preferences";
import { CLE_COURSE, type LigneReference } from "./ranger-sport";
import { alluresDepuis5km, EXERCICES_REFERENCE, referenceSport } from "./references";
import { VOLUME_MUSCU } from "./seances";

// Les réglages du sport : ce que la page lit, propose et enregistre.

/** Proposés tant que rien n'est réglé */
export function reglagesDeDepart(p: Profil): ReglagesSport {
  return { seances: Math.max(3, p.jours?.length ?? 0), lieux: ["salle", "dehors"], exclus: [], niveauMuscu: "pratique", niveauCourse: "pratique" };
}

/** Seuls les champs donnés changent. Le premier réglage fixe le jour de départ du programme. */
export function avecReglages(p: Profil, modif: Partial<ReglagesSport>, aujourdhui: string): Profil {
  const avant = p.sportReglages ?? reglagesDeDepart(p);
  return { ...p, sportReglages: { ...avant, ...modif, debut: avant.debut || aujourdhui } };
}

export function textePreferences(p: Profil): string {
  const pref = preferencesSport(p);
  const liste = (gout: string) => (Object.keys(TYPES_PREF) as (keyof typeof TYPES_PREF)[]).filter((c) => pref[c] === gout).map((c) => TYPES_PREF[c].toLowerCase());
  const [aime, peu] = [liste("aime"), liste("pasTrop")];
  return [aime.length ? `J’aime : ${aime.join(", ")}` : "", peu.length ? `Pas trop : ${peu.join(", ")}` : ""].filter(Boolean).join(" · ") || "Tout me va";
}

// ----- Les références (charges et allures) -----

/** Les champs du formulaire : facile, temps5, temps10, kg-… et reps-… */
export type TextesReferences = Record<string, string>;
type Course = { facile?: number; temps5?: number; temps10?: number };
export type ValeursReferences = { course: Course; muscu: Record<string, { kg: number; reps: number }> };

const nomExercice = (id: string) => EXERCICES[id]?.nom ?? id;
export const nomReference = (id: string) => nomExercice(id) + (/halt[eè]re/i.test(nomExercice(id)) ? " (un haltère)" : "");

/** Ce que le formulaire montre en s'ouvrant. Sans charge connue : celle estimée par la séance test, ramenée à 8 répétitions. */
export function textesReferences(d: DonneesSport): TextesReferences {
  const { course: c = {}, muscu: m = {} } = d.profil.sportReglages?.references ?? {};
  const estimees = d.profil.sportReglages ? referenceSport(d).e1rm : {};
  const textes: TextesReferences = { facile: texteAllure(c.facile).replace(" / km", ""), temps5: texteDuree(c.temps5), temps10: texteDuree(c.temps10) };
  for (const id of EXERCICES_REFERENCE) {
    const rm = estimees[id];
    const e = m[id]?.kg ? m[id] : rm ? { kg: Math.round(rm / (1 + 8 / 30) / 2.5) * 2.5, reps: 8 } : null;
    textes[`kg-${id}`] = e?.kg ? String(e.kg).replace(".", ",") : "";
    textes[`reps-${id}`] = e?.reps ? String(e.reps) : "";
  }
  return textes;
}

/** Les valeurs tapées, et la première erreur trouvée */
export function lireReferences(textes: TextesReferences): { valeurs: ValeursReferences; erreur: string | null } {
  const valeurs: ValeursReferences = { course: {}, muscu: {} };
  const erreurs: string[] = [];
  const lu = (nom: string) => (textes[nom] ?? "").trim();
  if (lu("facile")) {
    const a = lireAllure(lu("facile"));
    if (!a || a < 150 || a > 720) erreurs.push("L’allure facile s’écrit en minutes et secondes par km, par exemple 5:45.");
    else valeurs.course.facile = a;
  }
  for (const [cle, km, min, max] of [["temps5", 5, 720, 3600], ["temps10", 10, 1500, 7200]] as const) {
    if (!lu(cle)) continue;
    const sec = lireDuree(lu(cle));
    if (!sec || sec < min || sec > max) erreurs.push(`Le temps sur ${km} km s’écrit en minutes et secondes, par exemple ${km === 5 ? "25:30" : "52:40 ou 1:02:40"}.`);
    else valeurs.course[cle] = sec;
  }
  for (const id of EXERCICES_REFERENCE) {
    const [kgTexte, repsTexte] = [lu(`kg-${id}`), lu(`reps-${id}`)];
    if (!kgTexte && !repsTexte) continue;
    const [kg, reps] = [lireNombre(kgTexte), lireNombre(repsTexte)];
    if (!kg || kg <= 0 || kg > 400 || !reps || reps < 1 || reps > 30) erreurs.push(`${nomExercice(id)} : indique la charge en kg et le nombre de répétitions (1 à 30).`);
    else valeurs.muscu[id] = { kg, reps: Math.round(reps) };
  }
  return { valeurs, erreur: erreurs[0] ?? null };
}

/** Ce que l'appli en déduit, montré pendant la saisie */
export function apercuReferences({ course: c, muscu }: ValeursReferences, niveau: NiveauSport): { nom: string; valeur: string }[] {
  const p5 = c.temps5 ? c.temps5 / 5 : c.temps10 ? c.temps10 / 10 / 1.0425 : c.facile ? c.facile / 1.25 : null;
  const a = p5 && alluresDepuis5km(p5, c.facile);
  const volume = VOLUME_MUSCU[niveau];
  return [
    ...(a ? [{ nom: "Allure facile", valeur: texteAllure(a.facile) }, { nom: "Allure seuil", valeur: texteAllure(a.seuil) }, { nom: "Fractionné", valeur: texteAllure(a.fractionne) }] : []),
    ...Object.entries(muscu).map(([id, m]) => {
      const kg = unRM(m.kg, m.reps) / (1 + (parseInt(volume.reps, 10) + 2) / 30);
      const pas = kg < 20 ? 1 : 2.5;
      const arrondi = Math.max(pas, Math.round(kg / pas) * pas);
      return { nom: nomExercice(id), valeur: `${volume.series} × ${volume.reps} à ${fmt(arrondi, arrondi % 1 ? 1 : 0)} kg` };
    }),
  ];
}

/**
 * Seulement ce qui a été touché dans le formulaire : une charge apprise entre-temps n'est pas écrasée.
 * Un champ vidé oublie aussi la valeur apprise en séance, sinon elle reviendrait.
 */
export function demandesReferences(avant: TextesReferences, apres: TextesReferences, lignes: LigneReference[], aujourdhui: string): DemandeHorsLigne[] {
  const demandes: DemandeHorsLigne[] = [];
  const [a, b] = [lireReferences(avant).valeurs, lireReferences(apres).valeurs];
  const oublier = (cle: string) => {
    if (lignes.find((l) => l.cle === cle)?.seance) demandes.push({ table: "references_sport", action: "poser", cle, valeur: { seance: null } });
  };

  const { facile, temps5, temps10 } = b.course;
  if (facile !== a.course.facile || temps5 !== a.course.temps5 || temps10 !== a.course.temps10) {
    const ancienne = (lignes.find((l) => l.cle === CLE_COURSE)?.saisie ?? {}) as Course & { date5?: string; date10?: string };
    // Un temps pas touché garde son jour : c'est le plus récent qui donne les allures
    const jour = (nouveau: number, vieux: number | undefined, le: string | undefined) => (nouveau === vieux && le ? le : aujourdhui);
    demandes.push({
      table: "references_sport", action: "poser", cle: CLE_COURSE,
      valeur: { saisie: facile || temps5 || temps10 ? {
        ...(facile && { facile }),
        ...(temps5 && { temps5, date5: jour(temps5, ancienne.temps5, ancienne.date5) }),
        ...(temps10 && { temps10, date10: jour(temps10, ancienne.temps10, ancienne.date10) }),
        date: aujourdhui,
      } : null },
    });
    if (!facile) oublier(CLE_COURSE);
  }

  for (const id of EXERCICES_REFERENCE) {
    const [x, y] = [a.muscu[id], b.muscu[id]];
    if (x?.kg === y?.kg && x?.reps === y?.reps) continue;
    const saisie: ReferenceMuscu | null = y ? { ...y, rir: 0, date: aujourdhui, source: "profil" } : null;
    demandes.push({ table: "references_sport", action: "poser", cle: id, valeur: { saisie } });
    if (!y) oublier(id);
  }
  return demandes;
}

/** « Salle, dehors » */
export const texteMateriel = (p: Profil) => lieuxDisponibles(p).map((l, i) => (i ? LIEUX[l].nom.toLowerCase() : LIEUX[l].nom)).join(", ");

/** « Course et 2 charges » : ce qui est connu, saisi ou appris en séance */
export function texteReferences(d: DonneesSport): string {
  const { allures, e1rm } = referenceSport(d);
  const n = Object.keys(e1rm).length;
  return [allures && "Allures", n && `${n} charge${n > 1 ? "s" : ""}`].filter(Boolean).join(" et ") || "Aucune : une séance test les mesurera";
}
