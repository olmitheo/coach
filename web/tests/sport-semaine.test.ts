import { describe, expect, it } from "vitest";
import { ajouterJours, joursDeLaSemaine, lundiDe } from "@/lib/calculs/dates";
import { adaptation } from "@/lib/sport/adaptation";
import { chargeAffichee } from "@/lib/sport/charges";
import { EXERCICES_LISTE, exercicePourAffichage, lieuxPoidsDuCorps, nomExercice, texteExecution, versionPourLieux } from "@/lib/sport/exercices";
import { chargeSeance, estDure } from "@/lib/sport/placement";
import { planDeLaSemaine, planifierSemaine } from "@/lib/sport/semaine";
import type { DonneesSport } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

const NOMBRE = NOMBRE_SPORTIFS;
const ancien = new AncienMoteur();
const sansChange = (d: DonneesSport) => JSON.stringify(d);

describe(`sport : mêmes résultats sur ${NOMBRE} sportifs inventés`, () => {
  it("la semaine, la suivante, les charges affichées et les exercices bloqués", () => {
    const vus = new Set<string>();
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      const auj = moment.jour;
      const lundi = lundiDe(auj);
      const avant = sansChange(d);
      const suivant = ajouterJours(lundi, 7);
      // L'adaptation est calculée avant de toucher à la semaine, comme en vrai dans l'ancienne appli (elle est en mémoire)
      const un = planDeLaSemaine(d, auj, lundi);
      const deux = planDeLaSemaine({ ...d, plansSport: un?.plansSport ?? {} }, auj, suivant);
      const fin = { ...d, plansSport: deux?.plansSport ?? {} };
      const niveau = d.profil.sportReglages?.niveauMuscu ?? "pratique";
      const adapt = adaptation(fin);
      const seances = joursDeLaSemaine(lundi).map((j) => un?.plan.jours[j]);
      memeResultat(`semaine ${g}`, ancien.calculer(d, moment, `(() => { adaptation(); const lundi = lundiDe(cleDuJour()), suivant = ajouterJours(lundi, 7);
        planDeLaSemaine(lundi); planDeLaSemaine(suivant); return etat.plansSport; })()`), fin.plansSport);
      memeResultat(`exercices ${g}`, ancien.calculer(fin, moment, `joursDeLaSemaine(lundiDe(cleDuJour())).map((j) => { const s = etat.plansSport[lundiDe(j)].jours[j]; if (!s) return null; const pris = new Set();
        return (s.exercices || []).map((e) => { const v = exercicePourAffichage(e.id, pris, s.mode === 'poids' ? lieuxPoidsDuCorps() : null); if (v) pris.add(v.id);
          return [v, v ? texteExecution(v, etat.profil.sportReglages.niveauMuscu) : null, chargeAffichee(e, v, s), nomExercice(e.id)]; }); })`),
      seances.map((s) => {
        if (!s) return null;
        const pris = new Set<string>();
        return (s.exercices || []).map((e) => {
          const v = exercicePourAffichage(d.profil, e.id, pris, s.mode === "poids" ? lieuxPoidsDuCorps(d.profil) : null);
          if (v) pris.add(v.id);
          return [v, v ? texteExecution(v, niveau) : null, chargeAffichee(fin, e, v, s, adapt), nomExercice(e.id)];
        });
      }));
      expect(sansChange(d), "les données reçues ne changent pas").toBe(avant);
      Object.values(fin.plansSport).forEach((pl) => Object.values(pl.jours).forEach((s) => {
        vus.add(`${s.type}${s.sorte ? `-${s.sorte}` : ""}${s.mode ? `-${s.mode}` : ""}${s.court ? "-court" : ""}`);
        if (s.progres) vus.add("progres"); if (s.nouveaute) vus.add("nouveaute"); if (s.veilleTournoi) vus.add("veille"); if (s.lendemainTournoi) vus.add("lendemain");
        if (s.focus === "complet") vus.add("complet"); if (s.pause) vus.add("pause"); if (pl.allegee) vus.add(`allegee-${pl.allegee}`);
      }));
    }
    for (const cas of ["repos", "padel", "leger", "test", "muscu-salle", "muscu-poids", "muscu-salle-court", "muscu-poids-court", "cardio-fractionne", "cardio-agilite", "cardio-footing", "cardio-longue", "cardio-velo", "cardio-rameur",
      "cardio-velo-fractionne", "cardio-rameur-fractionne", "progres", "nouveaute", "veille", "lendemain", "complet", "pause", "allegee-reprise", "allegee-maintien", "allegee-dur"]) expect([...vus], cas).toContain(cas);
  });
});

describe("règles de sécurité du sport, sans se fier à l'ancien code", () => {
  it("jamais de séance intense ni de test la veille d'un tournoi, ni deux séances dures du même groupe de suite", () => {
    let veilles = 0;
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees, moment } = inventerSportif(g);
      const lundi = ajouterJours(lundiDe(moment.jour), 7); // une semaine entière, rien de fait
      const d = { ...donnees, profil: { ...donnees.profil, modifsSport: undefined } };
      const jours = joursDeLaSemaine(lundi);
      const plan = planifierSemaine(d, moment.jour, lundi)[lundi];
      jours.forEach((j, i) => {
        const s = plan.jours[j];
        const demain = ajouterJours(j, 1);
        if (d.tournois.includes(demain) && !d.tournois.includes(j)) {
          veilles += 1;
          expect(estDure(chargeSeance(s)) || s.type === "test", `veille de tournoi ${g} ${j}`).toBe(false);
        }
        const apres = i < 6 ? plan.jours[demain] : null;
        if (!apres || (s.type === "padel" && apres.type === "padel")) return; // deux tournois de suite : choisis par la personne
        const [a, b] = [chargeSeance(s), chargeSeance(apres)];
        expect((a.jambesDur && b.jambesDur) || (a.hautDur && b.hautDur), `48 h ${g} ${j}`).toBe(false);
      });
    }
    expect(veilles).toBeGreaterThan(NOMBRE / 40);
  });
  it("un exercice bloqué n'est jamais affiché", () => {
    for (let g = 1; g <= 500; g += 1) {
      const p = inventerSportif(g).donnees.profil;
      const bloques = p.sportReglages?.exclus ?? [];
      EXERCICES_LISTE.forEach((e) => {
        const v = exercicePourAffichage(p, e.id);
        if (v) expect(bloques.includes(v.id.split("@")[0]) || bloques.includes(v.base.id)).toBe(false);
      });
    }
    expect(versionPourLieux("inconnu", ["salle"])).toBeNull();
  });
});
