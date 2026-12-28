import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, Seance, SeancePrevue } from "@/lib/types";
import { seanceRealisee } from "./bases";
import { EXERCICES, versionPourLieux } from "./exercices";
import { type References, referenceSportBrute } from "./references";

// L'adaptation des charges, des répétitions et des allures : rejouée sur tout l'historique, dans l'ordre des dates.
// Si une séance est annulée ou corrigée, la suite se recalcule toute seule.

/** Le haut de la fourchette : « 8–10 » donne 10, « 12 » donne 12, « 45 s » donne null */
export function hautFourchette(reps: string | undefined): number | null {
  if (/s$/.test(String(reps).trim())) return null;
  const n = String(reps).match(/\d+/g);
  return n ? Number(n[n.length - 1]) : null;
}
export function estParHaltere(id: string): boolean {
  const v = versionPourLieux(id, ["salle"]);
  return !!v && /halt[eè]re/i.test(v.nom);
}
/** Arrondi au matériel : de 1 en 1 sous 20 kg (petits haltères), de 2,5 en 2,5 au-dessus */
export function arrondiMateriel(kg: number, versLeBas = false): number {
  const pas = kg < 20 ? 1 : 2.5;
  const n = kg / pas;
  return Math.max(pas, (versLeBas ? Math.floor(n) : Math.round(n)) * pas);
}
/** La charge calculée depuis la force estimée (sans l'adaptation) */
export function kgDepuisE1rm(ref: References, idBase: string, reps: string | undefined): number | null {
  const rm = ref.e1rm[idBase];
  const cible = parseInt(reps ?? "", 10);
  if (!rm || !cible) return null;
  return arrondiMateriel(rm / (1 + (cible + 2) / 30));
}

function prevuDe(d: DonneesSport, seance: Seance): SeancePrevue | null {
  const p = d.plansSport[lundiDe(seance.date)]?.jours[seance.date];
  return p && (!seance.planId || p.id === seance.planId) ? p : null;
}
/** Le type de course d'une séance : facile (footing, sortie longue) ou fractionné */
function typeAllure(seance: Seance, prevu: SeancePrevue | null): "facile" | "fractionne" | null {
  const cardioFait = prevu?.type === "cardio" && seance.statut === "fait" ? prevu.sorte : null;
  if (seance.type === "fractionne" || cardioFait === "fractionne") return "fractionne";
  if (seance.type === "footing" || cardioFait === "footing" || cardioFait === "longue") return "facile";
  return null;
}

/** Au poids du corps : la variante plus dure, quand les répétitions sont faciles depuis un moment */
const VARIANTE_PLUS_DURE: Record<string, string | undefined> = {
  pompes: "pompes-serrees", "pompes-larges": "pompes-serrees", "pompes-piquees": "pike-hold", "rowing-table": "tractions",
  "rowing-sac": "tractions", "squat-barre": "squat-bulgare", "squat-pause": "squat-bulgare", "fentes-marchees": "squat-bulgare",
  "fentes-arriere": "squat-bulgare", "montees-banc": "squat-bulgare", "pont-fessier": "hip-thrust", mollets: "mollets-une-jambe",
};

export type ChargeAdaptee = { kg: number; durs: number; date: string; repsCible: number | null; raison?: "douleur" | "baisse" | "garde" | "hausse" | null };
export type Adaptation = {
  charges: Record<string, ChargeAdaptee>;
  poids: Record<string, { bonus: number; remplace?: string }>;
  /** Secondes par km ajoutées ou retirées */
  course: { facile: number; fractionne: number };
};

export function adaptation(d: DonneesSport): Adaptation {
  const ref = referenceSportBrute(d);
  const res: Adaptation = { charges: {}, poids: {}, course: { facile: 0, fractionne: 0 } };
  const suites: Record<"facile" | "fractionne", string[]> = { facile: [], fractionne: [] }; // depuis le dernier ajustement d'allure

  d.seances.filter(seanceRealisee).sort((a, b) => a.date.localeCompare(b.date)).forEach((s) => {
    const prevu = prevuDe(d, s);
    const ok = s.ressenti === "facile" || s.ressenti === "correct";
    const dur = s.ressenti === "difficile";
    const mal = !!s.douleur;

    // Muscu et circuits
    if (prevu?.type === "muscu" && (s.type === "muscu" || s.statut === "fait")) {
      (prevu.exercices || []).forEach((e) => {
        const ex = EXERCICES[e.id];
        if (!ex || !["haut", "bas"].includes(ex.cat)) return;
        const top = hautFourchette(e.reps);
        const faites = (s.series?.[e.id] || []).filter((x) => x.fait);
        const toutEnHaut = !!top && e.series !== undefined && faites.length >= e.series && faites.every((x) => Number(x.reps) >= top);
        if (prevu.mode === "poids") {
          // Au poids du corps : +2 répétitions, puis une variante plus dure
          if (!faites.length || mal || !ok || !toutEnHaut) return;
          const p = res.poids[e.id] || (res.poids[e.id] = { bonus: 0 });
          const plusDure = VARIANTE_PLUS_DURE[e.id];
          if (p.bonus >= 6 && plusDure) { p.remplace = plusDure; p.bonus = 0; } else p.bonus = Math.min(6, p.bonus + 2);
          return;
        }
        // En salle : la charge de la séance, puis la suivante
        const avecKg = faites.map((x) => x.kg ?? 0).filter((kg) => kg > 0);
        const actuelle = res.charges[e.id] ? res.charges[e.id].kg : kgDepuisE1rm(ref, e.id, e.reps);
        const kg = avecKg.length ? Math.max(...avecKg) : s.series ? null : actuelle;
        if (!kg) return;
        const c = res.charges[e.id] || (res.charges[e.id] = { kg, durs: 0, date: s.date, repsCible: null });
        c.kg = kg;
        c.date = s.date;
        c.repsCible = parseInt(e.reps ?? "", 10) || null;
        if (mal) { c.raison = "douleur"; return; } // une douleur : on n'augmente rien
        if (dur) {
          c.durs += 1;
          if (c.durs >= 3) { c.kg = arrondiMateriel(kg * 0.9, true); c.durs = 0; c.raison = "baisse"; } else c.raison = "garde";
          return;
        }
        c.durs = 0;
        const reussi = s.series ? toutEnHaut && ok : s.ressenti === "facile"; // sans détail : « facile » suffit
        if (reussi) {
          let plus = ex.cat === "bas" ? 5 : 2.5;
          if (estParHaltere(e.id)) plus /= 2; // par haltère : la moitié
          c.kg = arrondiMateriel(kg + plus);
          c.raison = "hausse";
        } else c.raison = null;
      });
    }

    // Course : l'allure s'ajuste après plusieurs séances faciles ou dures
    const t = typeAllure(s, prevu);
    if (t && s.ressenti) {
      suites[t].push(mal ? "normal" : dur || s.repsTenues === false ? "dur" : s.ressenti === "facile" ? "facile" : "normal");
      const fin = (n: number, x: string) => suites[t].length >= n && suites[t].slice(-n).every((y) => y === x);
      if (fin(3, "facile")) { res.course[t] = Math.max(-30, res.course[t] - 5); suites[t] = []; }
      else if (fin(2, "dur")) { res.course[t] = Math.min(30, res.course[t] + 5); suites[t] = []; }
    }
  });
  return res;
}

/** « Si dur revient souvent » : la semaine suivante est allégée */
export function semaineAAlleger(seances: Seance[], lundi: string): boolean {
  const avant = ajouterJours(lundi, -7);
  const notees = seances.filter((s) => s.date >= avant && s.date < lundi && seanceRealisee(s) && s.ressenti);
  const durs = notees.filter((s) => s.ressenti === "difficile").length;
  return durs >= 3 || (durs >= 2 && durs * 2 >= notees.length);
}
