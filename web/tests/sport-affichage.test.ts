import { describe, expect, it } from "vitest";
import { joursDeLaSemaine, lundiDe } from "@/lib/calculs/dates";
import { adaptation } from "@/lib/sport/adaptation";
import { alerteDouleur, allureAffichee, exercicesAffiches, pourquoiSeance, resumeSeance } from "@/lib/sport/affichage";
import { referenceSport } from "@/lib/sport/references";
import { planDeLaSemaine } from "@/lib/sport/semaine";
import { AncienMoteur } from "./ancien-moteur";
import { inventerSportif } from "./sport-invente";

// Les textes de l'écran Sport, comparés à ceux de l'ancienne appli (js/ecran-sport.js).

const ancien = new AncienMoteur();
/** Le texte d'un morceau de page, sans les balises */
const lisible = (html: unknown) => String(html).replace(/<[^>]*>/g, "\n").replace(/&#39;|&#039;/g, "'").replace(/&amp;/g, "&").split("\n").map((l) => l.trim()).filter(Boolean);

describe("les textes d'une séance", () => {
  it("exercices, charges, allure, douleur : comme l'ancienne appli", () => {
    const vus = new Set<string>();
    for (let g = 1; g <= 300; g += 1) {
      const { donnees, moment } = inventerSportif(g);
      const lundi = lundiDe(moment.jour);
      const plans = planDeLaSemaine(donnees, moment.jour, lundi);
      if (!plans) continue;
      const d = { ...donnees, plansSport: plans.plansSport };
      const adapt = adaptation(d);
      const avant = ancien.calculer(d, moment, `joursDeLaSemaine(lundiDe(cleDuJour())).map((j) => { const s = etat.plansSport[lundiDe(j)].jours[j];
        return s ? [htmlExercices(s), htmlAllure(s, referenceSport()), htmlPrevuDetail(s, j), htmlPrevuHaut(s)] : null; })`) as (string[] | null)[];
      joursDeLaSemaine(lundi).forEach((j, i) => {
        const s = plans.plan.jours[j];
        const vieux = avant[i];
        if (!s || !vieux) return expect(s ?? null).toBe(vieux);
        const { exercices, douloureux, retires } = exercicesAffiches(d, s, j, adapt);
        const lignes = lisible(vieux[0]);
        expect((vieux[0].match(/<details/g) ?? []).length, `${g} ${j}`).toBe(exercices.length);
        for (const e of exercices) {
          for (const texte of [e.nom, e.prescription, e.muscles, e.execution, e.conseilCharge, e.consigne]) if (texte) expect(lignes, `${g} ${j}`).toContain(texte.trim());
          if (e.remplace) expect(lignes.join(" ")).toContain(e.remplace.replace("Remplace", "remplace"));
          if (e.prescription.includes(" kg")) vus.add("charge");
        }
        expect(lignes.join(" ").includes("à cause de la douleur")).toBe(douloureux > 0);
        expect(lignes.join(" ").includes("sans remplaçant possible")).toBe(retires > 0);
        // L'allure : les mêmes phrases, sauf l'endroit où entrer ses références
        const allure = allureAffichee(s, referenceSport(d, adapt)).map((t) => t.avant + (t.allure ?? "") + (t.apres ?? "")).join("").replace("ou dès que tu entres un temps de course dans les réglages du sport.", "");
        expect(allure.replace(/\s/g, ""), `${g} ${j}`).toBe(lisible(vieux[1]).join("").replace("ou tout de suite si tu entres tes références dans le profil.", "").replace(/\s/g, ""));
        const alerte = alerteDouleur(d, s, j);
        expect(vieux[2].includes('class="pourquoi"')).toBe(!!alerte);
        if (alerte) expect(lisible(vieux[2]).join(" ")).toContain(alerte);
        const haut = lisible(vieux[3]);
        expect(haut[haut.length - 1] === "i" ? "" : haut[haut.length - 1]).toBe(resumeSeance(s) || (pourquoiSeance(s).length ? "" : s.titre));
        if (allure) vus.add("allure"); if (alerte) vus.add("alerte"); if (douloureux) vus.add("douleur"); if (exercices.some((e) => e.remplace)) vus.add("remplace");
      });
    }
    expect([...vus].sort()).toEqual(["alerte", "allure", "charge", "douleur", "remplace"]);
  });
});
