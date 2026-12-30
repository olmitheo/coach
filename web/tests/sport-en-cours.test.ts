import { describe, expect, it } from "vitest";
import { formeSeanceEnCours } from "@/lib/formes/sport";
import { adaptation } from "@/lib/sport/adaptation";
import { changerSerie, commencer, finir, lireKg, lireReps, nombreCochees } from "@/lib/sport/seance-en-cours";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

// Le début de ouvrirSeanceEnCours (js/seance.js), sans l'affichage
const ANCIEN = `(() => { const { date, prevu } = args; const circuit = prevu.mode === 'poids'; const pris = new Set();
  return (prevu.exercices || []).map((e) => { const v = exercicePourAffichage(e.id, pris, circuit ? lieuxPoidsDuCorps() : null); if (!v) return null; pris.add(v.id);
    if (exerciceDouloureux(e.id, date)) return null; const c = !circuit ? chargeAffichee(e, v, prevu) : null; const kg = c ? c.kg : null;
    return { id: e.id, nom: v.nom, avecKg: !circuit && v.lieu === 'salle' && v.id === e.id && ['haut', 'bas'].includes(EXERCICES[e.id].cat),
      series: Array.from({ length: e.series || 1 }, () => ({ kg: kg || null, reps: hautFourchette(e.reps) || e.reps || null, fait: false })) }; }).filter(Boolean); })()`;

describe("commencer une séance", () => {
  it("les mêmes exercices, charges et répétitions que l'ancienne appli", () => {
    const ancien = new AncienMoteur();
    let [salle, circuits] = [0, 0];
    for (let g = 1; g <= NOMBRE_SPORTIFS; g += 3) {
      const { donnees: d, moment } = inventerSportif(g);
      if (!d.profil.sportReglages) continue;
      const adapt = adaptation(d);
      for (const [date, prevu] of Object.entries(Object.values(d.plansSport).at(-1)?.jours ?? {})) {
        if (prevu.type !== "muscu") continue;
        const b = commencer(d, prevu, date, adapt);
        expect(formeSeanceEnCours.safeParse(JSON.parse(JSON.stringify(b))).success).toBe(true);
        expect(JSON.stringify(b).length).toBeLessThan(10_000); // la base en accepte 30 000
        memeResultat(`séance ${g} ${date}`, ancien.calculer(d, moment, ANCIEN, { date, prevu }), b.exercices.map(({ id, nom, avecKg, series }) => ({ id, nom, avecKg, series })));
        if (b.circuit) circuits += 1;
        else salle += 1;
      }
    }
    expect(Math.min(salle, circuits)).toBeGreaterThan(20);
  });
});

describe("cocher, corriger, finir", () => {
  const { donnees } = inventerSportif(5);
  const d = { ...donnees, seances: [], profil: { ...donnees.profil, sportReglages: { ...donnees.profil.sportReglages!, lieux: ["salle" as const], exclus: [] } } };
  const b = commencer(d, { id: "plan-x", type: "muscu", intensite: "intense", titre: "Bas", focus: "bas", duree: 50, exercices: [{ id: "squat-barre", series: 2, reps: "8–10" }, { id: "planche", series: 1, reps: "45 s" }] }, "2026-12-28", adaptation(d));

  it("seuls les exercices cochés sont notés", () => {
    const apres = changerSerie(b, "squat-barre", 1, { kg: 80, reps: 9, fait: true });
    expect([nombreCochees(b), nombreCochees(apres)]).toEqual([0, 1]);
    expect(b.exercices[0].series[1].fait).toBe(false);
    const { donnees: notee } = finir(apres, { ressenti: "facile" });
    expect(notee).toMatchObject({ date: "2026-12-28", statut: "fait", type: "muscu", focus: "bas", duree: 50, planId: "plan-x", ressenti: "facile" });
    expect(Object.keys(notee?.series ?? {})).toEqual(["squat-barre"]);
    expect(notee?.series?.["squat-barre"][1]).toEqual({ kg: 80, reps: 9, fait: true });
    expect(finir(b, {}).donnees).not.toHaveProperty("series");
    expect(finir(b, { mal: "on" }).erreur).toBe("Indique où tu as eu mal.");
  });
  it("une valeur impossible est vide, un temps reste un texte", () => {
    expect([lireKg("62,5"), lireKg(""), lireKg("-3"), lireKg("9000")]).toEqual([62.5, null, null, null]);
    expect([lireReps("9", "8–10"), lireReps("abc", "8–10"), lireReps("50 s", "45 s"), lireReps("50", "45 s"), lireReps(" ", "45 s")]).toEqual([9, null, "50 s", 50, null]);
  });
});
