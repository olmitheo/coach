import { describe, expect, it } from "vitest";
import { formeAlimentPerso, formeLignesPlat } from "@/lib/formes/aliments";
import { lire } from "@/lib/formes/commun";
import { formeProfil } from "@/lib/formes/profil";
import { ALIMENTS_INVENTES, inventerPersonne } from "./profils-inventes";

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
