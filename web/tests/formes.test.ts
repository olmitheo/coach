import { describe, expect, it } from "vitest";
import { formeDonneesWhoop, formeSeance, formeSemaineSport } from "@/lib/formes/sport";
import { majFlamme } from "@/lib/calculs/flamme";
import { formeAlimentPerso, formeLignesPlat } from "@/lib/formes/aliments";
import { lire } from "@/lib/formes/commun";
import { formeProfil } from "@/lib/formes/profil";
import { formeActionsCoach, formeFlamme } from "@/lib/formes/suivi";
import { ALIMENTS_INVENTES, De, inventerFlamme, inventerPersonne } from "./profils-inventes";
import { inventerLignesWhoop, inventerSportif } from "./sport-invente";

describe("forme du profil", () => {
  it("accepte les profils inventés et garde les champs inconnus", () => {
    for (let graine = 1; graine <= 500; graine += 1) {
      const profil = { ...inventerPersonne(graine).donnees.profil, champFutur: { a: 1 } };
      const r = lire(formeProfil, profil);
      expect(r).toEqual({ ok: true, donnees: profil });
    }
  });
  it("signale le champ, jamais la valeur", () => {
    const { profil } = inventerPersonne(1).donnees;
    const r = lire(formeProfil, { ...profil, poids: "quatre-vingts", sexe: "secret", debut: { date: "2026-02-30", kg: 70 } });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erreurs.map((e) => e.split(" : ")[0]).sort()).toEqual(["debut.date", "poids", "sexe"]);
    expect(r.erreurs.join()).not.toMatch(/quatre|secret|2026/);
  });
  it("refuse un nombre impossible, un texte trop long, une liste géante", () => {
    const { profil } = inventerPersonne(1).donnees;
    for (const faux of [{ age: Number.NaN }, { poids: -80 }, { taille: Infinity }, { sportAutre: "x".repeat(101) }, { jours: Array(8).fill("lun") }]) {
      expect(lire(formeProfil, { ...profil, ...faux }).ok, JSON.stringify(Object.keys(faux))).toBe(false);
    }
    expect(lire(formeProfil, null)).toEqual({ ok: false, erreurs: ["(racine) : invalid_type"] });
  });
});

describe("formes des aliments et des plats", () => {
  it("accepte les aliments inventés, refuse des kcal négatives ou un nom vide", () => {
    for (const a of ALIMENTS_INVENTES) expect(lire(formeAlimentPerso, a)).toEqual({ ok: true, donnees: a });
    expect(lire(formeAlimentPerso, { ...ALIMENTS_INVENTES[0], kcal: -1 }).ok).toBe(false);
    expect(lire(formeAlimentPerso, { ...ALIMENTS_INVENTES[0], nom: "" }).ok).toBe(false);
  });
  it("contrôle les lignes d'un plat", () => {
    expect(lire(formeLignesPlat, [{ alimentId: "c9104", mange: 150, portion: { cle: "cas", nombre: 2 } }]).ok).toBe(true);
    expect(lire(formeLignesPlat, [{ mange: 150 }])).toEqual({ ok: false, erreurs: ["0.alimentId : invalid_type"] });
  });
});

describe("formes du suivi", () => {
  it("accepte toutes les flammes calculées", () => {
    for (let g = 1; g <= 200; g += 1) {
      const f = majFlamme(inventerFlamme(new De(g), "2026-12-28"), "2026-12-28");
      expect(lire(formeFlamme, f)).toEqual({ ok: true, donnees: f });
    }
    expect(lire(formeFlamme, { serie: -1, record: 0, jokers: 0, dernier: null, message: null }).ok).toBe(false);
  });
  it("contrôle les propositions du coach", () => {
    const action = { type: "kcal", kcal: 2000, statut: "attente", resume: { titre: "Nouvel objectif", lignes: ["Au lieu de 2 100 kcal."], alerte: "" } };
    expect(lire(formeActionsCoach, [action])).toEqual({ ok: true, donnees: [action] });
    expect(lire(formeActionsCoach, [{ ...action, type: "effacer" }]).ok).toBe(false);
  });
});

describe("formes du sport", () => {
  it("accepte tout ce que les calculs fabriquent, sans rien perdre", () => {
    for (let g = 1; g <= 300; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      expect(lire(formeProfil, d.profil)).toEqual({ ok: true, donnees: d.profil });
      d.seances.forEach((s) => expect(lire(formeSeance, s)).toEqual({ ok: true, donnees: s }));
      Object.values(d.plansSport).forEach((p) => expect(lire(formeSemaineSport, p)).toEqual({ ok: true, donnees: p }));
      inventerLignesWhoop(g, d, moment.jour).forEach((l) => expect(lire(formeDonneesWhoop, l.donnees)).toEqual({ ok: true, donnees: l.donnees }));
    }
  });
  it("signale le champ faux, jamais sa valeur", () => {
    const s = { id: "a", date: "2026-12-28", statut: "fait", type: "muscu", series: { "squat-barre": [{ kg: "soixante", reps: 8, fait: true }] } };
    const r = lire(formeSeance, s);
    expect(r).toEqual({ ok: false, erreurs: ["series.squat-barre.0.kg : invalid_type"] });
    expect(lire(formeSemaineSport, { jours: { lundi: { type: "repos", intensite: "repos", titre: "Repos" } } }).ok).toBe(false);
    expect(lire(formeDonneesWhoop, { effort: 40 }).ok).toBe(false);
  });
});
