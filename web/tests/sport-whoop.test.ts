import { describe, expect, it } from "vitest";
import { joursDeLaSemaine, lundiDe } from "@/lib/calculs/dates";
import { appliquerChoixRecup, appliquerWhoop, choixRecupPossible, effortDu, recuperationDu, retirerDonneesWhoop, sommeilDu, versionLegere } from "@/lib/sport/whoop";
import type { DonneesSport } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerLignesWhoop, inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

const NOMBRE = NOMBRE_SPORTIFS;
const ancien = new AncienMoteur();
const sansChange = (d: DonneesSport) => JSON.stringify(d);

describe(`sport : mêmes résultats sur ${NOMBRE} sportifs inventés`, () => {
  it("Whoop : séances reconnues, dépense mesurée, version légère, déconnexion", () => {
    const vus = { fait: 0, autre: 0, complete: 0, depense: 0, legere: 0 };
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      const auj = moment.jour;
      const lignes = inventerLignesWhoop(g, d, auj);
      if (g % 3 === 0) d.profil.whoopIgnorees = ["w2", "w5"];
      const avant = sansChange(d);
      let n = 0;
      const r = appliquerWhoop(d, lignes, auj, () => ({ id: `n${(n += 1)}` }));
      memeResultat(`whoop ${g}`, ancien.calculer(d, moment, "(() => { cacheWhoop = { lignes: args }; let n = 0; nouvelId = () => `n${n += 1}`; adaptation(); const change = appliquerWhoop(); return [change, etat.seances, etat.plansSport, etat.profil]; })()", lignes),
        [r.change, r.seances, r.plansSport, r.profil]);
      expect(sansChange(d)).toBe(avant);
      const lundi = lundiDe(auj);
      const plan = r.plansSport[lundi];
      const jours = joursDeLaSemaine(lundi).filter((j) => plan.jours[j]);
      const force = { ...plan, choixRecup: { [auj]: "legere" as const } };
      const etat2 = { ...d, profil: r.profil, seances: r.seances, plansSport: { ...r.plansSport, [lundi]: force } };
      memeResultat(`récup ${g}`, ancien.calculer(etat2, moment, `(() => { cacheWhoop = { lignes: args }; const a = cleDuJour(), plan = etat.plansSport[lundiDe(a)];
        const j = joursDeLaSemaine(lundiDe(a)).filter((x) => plan.jours[x]); const legeres = j.map((x) => versionLegere(plan.jours[x], x));
        const lien = htmlVersionLegere(plan, a); appliquerChoixRecup(plan, a);
        return [recuperationDu(a), effortDu(a), sommeilDu(a), lien ? lien.match(/data-recup="(.*?)"/)[1] : null, legeres, plan]; })()`, lignes),
      [recuperationDu(lignes, auj), effortDu(lignes, auj), sommeilDu(lignes, auj), choixRecupPossible(plan, r.seances, lignes, auj, auj), jours.map((j) => versionLegere(r.profil, plan.jours[j], j)), appliquerChoixRecup(r.profil, force, r.seances, auj)]);
      const s = retirerDonneesWhoop(etat2, auj);
      memeResultat(`déconnexion ${g}`, ancien.calculer(etat2, moment, "(adaptation(), retirerDonneesWhoop(), [etat.seances, etat.plansSport, etat.profil])"), [s.seances, s.plansSport, s.profil]);
      r.seances.filter((x) => x.id.startsWith("n")).forEach((x) => { if (x.statut === "fait") vus.fait += 1; if (x.statut === "autre") vus.autre += 1; });
      if (r.seances.some((x) => x.whoop && x.source !== "whoop")) vus.complete += 1;
      if (r.profil.depenseWhoop !== d.profil.depenseWhoop) vus.depense += 1;
      if (choixRecupPossible(plan, r.seances, lignes, auj, auj)) vus.legere += 1;
    }
    for (const [cas, combien] of Object.entries(vus)) expect(combien, cas).toBeGreaterThan(NOMBRE / 200);
  });
});
