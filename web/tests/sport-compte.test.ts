import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { formeModification } from "@/lib/formes/modifications";
import { preparer } from "@/lib/donnees/envoyer";
import { adaptation } from "@/lib/sport/adaptation";
import { demandesSemaines, demandeTournoi, majSemaines } from "@/lib/sport/demandes";
import { allegerSemaine, composerReferences, donneesSport, type LigneReference, rangerSemaines, SPORT_VIDE } from "@/lib/sport/ranger-sport";
import { planDeLaSemaine, reorganiser } from "@/lib/sport/semaine";
import type { DonneesSport, Profil, Seance } from "@/lib/types";
import { inventerSportif } from "./sport-invente";

// Le sport du compte : ce qui est lu, gardé, et refait tout seul.

const NOMBRE = 300;
/** Comme la base : les champs reviennent dans un autre ordre, sans les « undefined » */
const relu = <T>(x: T): T => JSON.parse(JSON.stringify(x), (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v));
/** Un sportif dont la semaine et la suivante sont déjà enregistrées */
function pret(graine: number) {
  const { donnees, moment: { jour: auj } } = inventerSportif(graine);
  const lundi = lundiDe(auj);
  const suivant = ajouterJours(lundi, 7);
  const d: DonneesSport = relu({ ...donnees, plansSport: majSemaines(donnees, auj, suivant) });
  return { d, auj, lundi, suivant };
}
const sansEmpreinte = (plans: DonneesSport["plansSport"]) => Object.fromEntries(Object.entries(plans).map(([l, p]) => [l, { ...p, empreinte: undefined }]));

describe("la semaine se refait quand il le faut", () => {
  it("enregistrée puis relue : plus rien à faire, le jour même", () => {
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees, moment: { jour: auj } } = inventerSportif(g);
      const apres = majSemaines(donnees, auj, lundiDe(auj));
      const demandes = demandesSemaines(donnees.plansSport, apres, {}, auj);
      expect(demandes.length, `sportif ${g}`).toBeGreaterThan(0);
      preparer(demandes, new Date()).forEach((m) => expect(formeModification.safeParse(relu(m)).error?.issues ?? []).toEqual([]));
      const d = relu({ ...donnees, plansSport: apres });
      expect(demandesSemaines(d.plansSport, majSemaines(d, auj, lundiDe(auj)), {}, auj), `sportif ${g}`).toEqual([]);
    }
  });

  it("un tournoi coché : la même semaine qu'avec l'ancien appel à reorganiser", () => {
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { d, auj, lundi, suivant } = pret(g);
      const samedi = ajouterJours(g % 2 ? lundi : suivant, 5);
      if (samedi < auj || d.tournois.includes(samedi)) continue;
      const change = { ...d, tournois: [...d.tournois, samedi].sort() };
      let attendu = reorganiser(change, auj, lundiDe(samedi));
      for (const l of [lundi, suivant]) attendu = planDeLaSemaine({ ...change, plansSport: attendu }, auj, l)?.plansSport ?? attendu;
      expect(relu(sansEmpreinte(majSemaines(change, auj, suivant))), `sportif ${g}`).toEqual(relu(sansEmpreinte(attendu)));
    }
  });

  it("une semaine sans empreinte (ancienne appli) la reçoit, sans être refaite", () => {
    const { d, auj, lundi } = pret(3);
    const ancienne = { ...d, plansSport: relu(sansEmpreinte(d.plansSport)) };
    expect(majSemaines(ancienne, auj, lundi)).toEqual(d.plansSport);
  });

  it("suit la pause, les réglages, la phase, une séance ou une douleur ; pas une charge apprise", () => {
    const { d, auj, lundi } = pret(5);
    const refaite = (x: DonneesSport) => majSemaines(x, auj, lundi)[lundi].empreinte !== d.plansSport[lundi].empreinte;
    const p = d.profil;
    const r = p.sportReglages!;
    const s: Seance = { id: "x", date: auj, statut: "fait", type: "muscu" };
    const avec = (profil: Partial<Profil>) => ({ ...d, profil: { ...p, ...profil } });
    expect(refaite(avec({ pause: { debut: auj, fin: null, motif: "vacances" } }))).toBe(true);
    expect(refaite(avec({ reprise: { debut: auj, fin: ajouterJours(auj, 6) } }))).toBe(true);
    expect(refaite(avec({ sportReglages: { ...r, seances: r.seances === 3 ? 4 : 3 } }))).toBe(true);
    expect(refaite(avec({ sportReglages: { ...r, exclus: [...(r.exclus ?? []), "squat-barre"] } }))).toBe(true);
    expect(refaite({ ...d, seances: [...d.seances, s] })).toBe(true);
    const note = { ...d, seances: [...d.seances, s] };
    const garde = majSemaines(note, auj, lundi)[lundi].empreinte;
    const suite = (plus: Partial<Seance>) => majSemaines({ ...d, seances: [...d.seances, { ...s, ...plus }] }, auj, lundi)[lundi].empreinte !== garde;
    expect([suite({ ressenti: "difficile" }), suite({ douleur: { zone: "genou" } }), suite({ douleur: { zone: "genou", levee: auj } })]).toEqual([true, true, true]);
    expect(suite({ charges: { "squat-barre": { kg: 60, reps: 8 } } })).toBe(false);
    expect(refaite(avec({ poids: p.poids + 1, sportReglages: { ...r, lieux: [...(r.lieux ?? [])].reverse(), references: { muscu: { "squat-barre": { kg: 60, reps: 8, date: auj } } } } }))).toBe(false);
  });

  it("en pause : les jours qui restent deviennent « Pause », puis reviennent", () => {
    const { d, auj, lundi } = pret(5);
    const pause = { ...d, profil: { ...d.profil, pause: { debut: auj, fin: null, motif: "vacances" } }, tournois: [] };
    const plans = majSemaines(pause, auj, lundi);
    expect(plans[lundi].jours[ajouterJours(lundi, 6)].titre).toBe("Pause");
    const apres = majSemaines({ ...pause, profil: d.profil, plansSport: plans }, auj, lundi);
    expect(Object.values(apres[lundi].jours).some((s) => s.pause)).toBe(false);
  });

  it("jamais une semaine passée, ni « poser » : l'heure d'un ajustement suit la version de départ", () => {
    const { d, auj, lundi } = pret(7);
    const le = "2026-01-05T08:00:00.123456+00:00";
    const apres = { ...d.plansSport, [ajouterJours(lundi, -7)]: { jours: {} }, [lundi]: { ...d.plansSport[lundi], empreinte: "autre" } };
    expect(demandesSemaines(d.plansSport, apres, { [lundi]: le }, auj)).toEqual([{ table: "semaines_sport", action: "ajuster", cle: lundi, valeur: apres[lundi], quand: "2026-01-05T08:00:00.124Z" }]);
  });

  it("tournois : un jour ajouté ou retiré, sans doublon", () => {
    expect(demandeTournoi(["2026-01-10"], "2026-01-03", true).action).toBe("poser");
    expect("valeur" in demandeTournoi([], "2026-01-03", true) && [demandeTournoi(["2026-01-10", "2026-01-03"], "2026-01-03", true), demandeTournoi(["2026-01-03"], "2026-01-03", false)].map((x) => "valeur" in x && x.valeur)).toEqual([["2026-01-03", "2026-01-10"], []]);
  });
});

describe("les vieilles semaines, sans leurs textes", () => {
  it("donnent exactement les mêmes charges, répétitions et allures", () => {
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d } = inventerSportif(g);
      const plansSport = Object.fromEntries(Object.entries(d.plansSport).map(([l, p]) => [l, allegerSemaine(p)]));
      expect(adaptation({ ...d, plansSport }), `sportif ${g}`).toEqual(adaptation(d));
    }
  });
  it("les 8 dernières semaines, celles que l'écran montre, restent entières", () => {
    const { d, lundi } = pret(5);
    const ligne = (n: number) => ({ lundi: ajouterJours(lundi, 7 * n), donnees: d.plansSport[lundi], modifie_le: "2026-01-05T08:00:00+00:00" });
    const { plansSport, semainesLe } = rangerSemaines([ligne(0), ligne(-9), ligne(-10)], lundi);
    expect([plansSport[ligne(0).lundi], plansSport[ligne(-9).lundi]]).toEqual([d.plansSport[lundi], d.plansSport[lundi]]);
    expect(Object.values(plansSport[ligne(-10).lundi].jours).some((s) => s.description || s.pourquoi)).toBe(false);
    expect(Object.keys(semainesLe)).toHaveLength(3);
  });
});

describe("les références", () => {
  const l = (x: Partial<LigneReference>): LigneReference => ({ cle: "squat-barre", saisie: null, saisie_le: null, seance: null, seance_le: null, ...x });
  const kg = (x: Partial<LigneReference>) => composerReferences([l(x)]).muscu?.["squat-barre"]?.kg;
  it("la plus récente compte, et la valeur saisie revient quand celle de la séance est oubliée", () => {
    const saisie = { kg: 60, reps: 8, date: "2026-01-05" };
    expect(kg({ saisie })).toBe(60);
    expect(kg({ saisie, seance: { kg: 70, reps: 8, date: "2026-01-06" } })).toBe(70);
    expect(kg({ saisie, seance: { kg: 50, reps: 8, date: "2026-01-04" } })).toBe(60);
    expect(kg({ saisie, seance: null, seance_le: "2026-01-06T10:00:00+00:00" })).toBe(60);
    const memeJour = { saisie, seance: { kg: 70, reps: 8, date: "2026-01-05" } };
    expect(kg({ ...memeJour, saisie_le: "2026-01-05T10:00:00+00:00", seance_le: "2026-01-05T18:00:00.5+00:00" })).toBe(70);
    expect(kg({ ...memeJour, saisie_le: "2026-01-05T19:00:00+00:00", seance_le: "2026-01-05T18:00:00.5+00:00" })).toBe(60);
    expect(composerReferences([l({})])).toEqual({ course: {}, muscu: {} });
  });
  it("course : les temps des réglages, et l'allure facile la plus récente", () => {
    const course = (x: Partial<LigneReference>) => composerReferences([l({ cle: "course", ...x })]).course;
    const saisie = { temps5: 1500, date5: "2026-01-05", facile: 350, date: "2026-01-05" };
    expect(course({ saisie })).toEqual({ temps5: 1500, date5: "2026-01-05", facile: 350 });
    expect(course({ saisie, seance: { facile: 340, date: "2026-01-08" } })).toEqual({ temps5: 1500, date5: "2026-01-05", facile: 340 });
    expect(course({ saisie: { temps5: 1500, date5: "2026-01-05", date: "2026-01-09" }, seance: { facile: 340, date: "2026-01-08" } })).toEqual({ temps5: 1500, date5: "2026-01-05", facile: 340 });
  });
  it("viennent de la table, jamais du profil", () => {
    const { profil } = inventerSportif(5).donnees;
    const d = donneesSport({ ...profil, sportReglages: { ...profil.sportReglages!, references: { muscu: { mollets: { kg: 1, reps: 1 } } } } }, { ...SPORT_VIDE, references: [l({ saisie: { kg: 60, reps: 8 } })] });
    expect(d.profil.sportReglages?.references).toEqual({ course: {}, muscu: { "squat-barre": { kg: 60, reps: 8 } } });
  });
});
