import { describe, expect, it } from "vitest";
import { ALIMENTS_LISTE, BOISSONS, enGrammes, enMesure, portionsPour, textePoidsUnite, texteQuantite, texteUnite, tousLesAliments, trouverAliment } from "@/lib/aliments/catalogue";
import { CIQUAL } from "@/lib/aliments/ciqual";
import { LISTE_ALIMENTS, LISTE_BOISSONS, UNITES } from "@/lib/aliments/liste";
import { chercherAliments, sansAccents } from "@/lib/aliments/recherche";
import { estimerDepenseReelle, propositionAjustement } from "@/lib/calculs/ajustement";
import { bornesKcal, calculerPlan, depenseWhoopValable, planDuJour } from "@/lib/calculs/calories";
import { ajouterJours, dateCourte, dateLongue, ecartEnJours, jourSemaine, lundiDe, momentLocal } from "@/lib/calculs/dates";
import { migrerProfil, type AncienProfil } from "@/lib/calculs/migration";
import { fmt, lireNombre } from "@/lib/calculs/nombres";
import { poidsActuel, poidsMoyen7j, poidsViseAtteint } from "@/lib/calculs/poids";
import * as reglages from "@/lib/calculs/reglages";
import { jourBienNote, REPAS, totalJour } from "@/lib/calculs/repas";
import type { Aliment, Donnees, Profil } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { ALIMENTS_INVENTES, inventerPersonne } from "./profils-inventes";

const NOMBRE = 2000;
const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };

it("le test tourne bien dans le fuseau annoncé", () => {
  const attendu: Record<string, number> = { "Europe/Paris": -120, UTC: 0, "America/New_York": 240 };
  expect(new Date(2026, 6, 1).getTimezoneOffset()).toBe(attendu[process.env.TZ ?? ""]);
});

describe("tables recopiées à l'identique", () => {
  it("aliments", () => {
    memeResultat("Ciqual", ancien.calculer({}, MOMENT, "CIQUAL"), CIQUAL);
    memeResultat("liste", ancien.calculer({}, MOMENT, "[UNITES, LISTE_ALIMENTS, LISTE_BOISSONS]"), [UNITES, LISTE_ALIMENTS, LISTE_BOISSONS]);
    memeResultat("index", ancien.calculer({}, MOMENT, "[...INDEX_ALIMENTS].map(([id, a]) => [id, { ...a, nomSimple: undefined, nomComplet: undefined }])"),
      (ancien.calculer({}, MOMENT, "[...INDEX_ALIMENTS.keys()]") as string[]).map((id) => [id, trouverAliment(id)]));
    memeResultat("boissons", ancien.calculer({}, MOMENT, "BOISSONS.map((b) => [b.nom, b.liste.map((a) => a.id)])"), BOISSONS.map((b) => [b.nom, b.liste.map((a) => a.id)]));
  });
  it("réglages", () => {
    for (const nom of ["OBJECTIFS", "TRAVAILS", "SPORTS", "LISTE_SPORTS", "INTENSITES", "RYTHMES", "JOURS", "KCAL_PAR_KG", "AGE_DEFICIT", "MINIMUM_KCAL"] as const) {
      memeResultat(nom, ancien.calculer({}, MOMENT, nom), reglages[nom]);
    }
    memeResultat("REPAS", ancien.calculer({}, MOMENT, "REPAS"), REPAS);
  });
});

describe("mêmes résultats que l'ancienne appli", () => {
  it("dates et nombres", () => {
    for (let i = 0; i < 1500; i += 1) {
      const jour = ajouterJours("2026-01-01", i);
      const autre = ajouterJours(jour, (i * 37) % 400);
      memeResultat(jour, ancien.calculer({}, MOMENT, `[ajouterJours(args[0], -9), ajouterJours(args[0], 200), ecartEnJours(args[0], args[1]), ecartEnJours(args[1], args[0]),
        jourSemaine(args[0]), lundiDe(args[0]), dateLongue(args[0]), dateCourte(args[0])]`, [jour, autre]),
      [ajouterJours(jour, -9), ajouterJours(jour, 200), ecartEnJours(jour, autre), ecartEnJours(autre, jour), jourSemaine(jour), lundiDe(jour), dateLongue(jour), dateCourte(jour)]);
    }
    const textes = ["87,5", " 87.5 ", "", "abc", "1 200", "-3", "0", null, "1e3", "1,2,3"];
    memeResultat("lireNombre", ancien.calculer({}, MOMENT, "args.map(lireNombre)", textes), textes.map(lireNombre));
    const nombres = [0, 1480, 87.85, -12.345, 1234567.891];
    memeResultat("fmt", ancien.calculer({}, MOMENT, "args.flatMap((n) => [fmt(n), fmt(n, 1), fmt(n, 2)])", nombres), nombres.flatMap((n) => [fmt(n), fmt(n, 1), fmt(n, 2)]));
  });

  it("recherche, unités et quantités", () => {
    const recherches = ["riz", "pâtes", "PATES crues", "œuf", "oeuf", "filet poulet", "0 %", "lait", "barre", "retiré", "", "  ", "zzz", "yaourt 0", "a"];
    const etat = { aliments: ALIMENTS_INVENTES, poidsUnites: { "c22000|oeuf": 60, "uperso2|portion": 250 } };
    for (const r of recherches) {
      memeResultat(r, ancien.calculer(etat, MOMENT, "chercherAliments(args).map((a) => a.id)", r), chercherAliments(r, ALIMENTS_INVENTES).map((a) => a.id));
      memeResultat(r, ancien.calculer(etat, MOMENT, "sansAccents(args)", r), sansAccents(r));
    }
    const decrire = (a: Aliment) => {
      const unites = portionsPour(a, etat.poidsUnites);
      return [a.id, unites, unites.map(textePoidsUnite), unites.map((u) => [texteUnite(1, u), texteUnite(2.5, u)]), texteQuantite(a, 237.4), enMesure(180, a.boisson), enGrammes(33, a.boisson)];
    };
    memeResultat("unités", ancien.calculer(etat, MOMENT, `tousLesAliments().map((a) => { const u = portionsPour(a);
      return [a.id, u, u.map(textePoidsUnite), u.map((x) => [texteUnite(1, x), texteUnite(2.5, x)]), texteQuantite(a, 237.4), enMesure(180, a.boisson), enGrammes(33, a.boisson)]; })`),
    tousLesAliments(ALIMENTS_INVENTES).map(decrire));
    expect(ALIMENTS_LISTE.length).toBeGreaterThan(200);
  });

  it(`calories, poids et ajustement sur ${NOMBRE} personnes inventées`, () => {
    const vus = { sources: new Set<string>(), modes: new Set<string>(), propositions: 0, minimum: 0, mineurs: 0 };
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      const auj = moment.jour;
      const avant = JSON.stringify(d);
      const plan = planDuJour(d, auj);
      const proposition = propositionAjustement(d, auj);
      const jours = [auj, ajouterJours(auj, -1), ajouterJours(auj, -10)];
      memeResultat(`personne ${graine}`, ancien.calculer(d, moment, `[planDuJour(), propositionAjustement(), estimerDepenseReelle(), poidsActuel(), poidsMoyen7j(),
        poidsViseAtteint(etat.profil, poidsActuel().kg), depenseWhoopValable(etat.profil), bornesKcal(planDuJour().depense),
        args.map((j) => [jourBienNote(j), totalJour(j, 'mange'), totalJour(j, 'prevu')])]`, jours),
      [plan, proposition, estimerDepenseReelle(d, auj), poidsActuel(d.profil, d.pesees, auj), poidsMoyen7j(d.pesees, auj),
        poidsViseAtteint(d.profil, poidsActuel(d.profil, d.pesees, auj).kg), depenseWhoopValable(d.profil, auj), bornesKcal(plan.depense, d.profil),
        jours.map((j) => [jourBienNote(d, j), totalJour(d, j, "mange"), totalJour(d, j, "prevu")])]);
      expect(JSON.stringify(d), "les données reçues ne changent pas").toBe(avant);

      // Règles de sécurité, vérifiées sans l'ancien code
      expect(plan.cible).toBeGreaterThanOrEqual(d.profil.sexe === "homme" ? 1500 : 1200);
      if (d.profil.age < 18) {
        vus.mineurs += 1;
        expect(plan.cible).toBeGreaterThanOrEqual(plan.depense - 6); // l'arrondi à la dizaine seulement
      }
      vus.sources.add(plan.source);
      vus.modes.add(plan.modeCalories);
      if (proposition) vus.propositions += 1;
      if (plan.detail.auMinimum) vus.minimum += 1;
    }
    // Les personnes inventées passent bien par tous les cas
    expect([...vus.sources].sort()).toEqual(["ajustement", "bracelet", "formule", "whoop"]);
    expect([...vus.modes].sort()).toEqual(["atteint", "maintien", "normal", "pause"]);
    expect(vus.propositions).toBeGreaterThan(50);
    expect(vus.minimum).toBeGreaterThan(50);
    expect(vus.mineurs).toBeGreaterThan(100);
  });

  it("anciens formats de profil", () => {
    const anciens: AncienProfil[] = [
      { activite: "sedentaire" }, { activite: "elevee", objectif: "gras" }, { activite: "?", objectif: "force", rythme: "rapide" },
      { objectif: "inconnu", sportNom: "Badminton ou padel", epreuve: { sport: "Badminton ou padel" } }, { travail: "debout", activite: "legere", jours: ["lun"] },
    ];
    for (const p of anciens) {
      const copie = JSON.stringify(p);
      memeResultat(copie, ancien.calculer({}, MOMENT, "migrerProfil(args)", p), migrerProfil(p));
      expect(JSON.stringify(p)).toBe(copie);
    }
  });
});

const PROFIL: Profil = { sexe: "homme", age: 30, taille: 180, poids: 80, objectif: "perte", rythme: "normal", poidsVise: 74, travail: "assis", sport: "3-4", jours: [] };
const AUJ = "2026-12-28";

describe("cas limites", () => {
  it("la dépense suit l'ordre : ajustement, Whoop, bracelet, formule", () => {
    const whoop = { kcal: 2700, depuis: "2026-12-01", derniere: "2026-12-27" };
    const source = (p: Partial<Profil>) => calculerPlan({ ...PROFIL, ...p }, 80, AUJ).source;
    expect(source({})).toBe("formule");
    expect(source({ depenseBracelet: 2500 })).toBe("bracelet");
    expect(source({ depenseBracelet: 2500, depenseWhoop: whoop })).toBe("whoop");
    expect(source({ depenseWhoop: whoop, depenseAjustee: { kcal: 2600, date: "2026-12-01" } })).toBe("ajustement");
    expect(source({ depenseWhoop: whoop, depenseAjustee: { kcal: 2600, date: "2026-11-30" } })).toBe("whoop");
  });
  it("Whoop compte jusqu'à 14 jours après sa dernière donnée", () => {
    const avec = (derniere: string) => calculerPlan({ ...PROFIL, depenseWhoop: { kcal: 2700, depuis: "2026-01-01", derniere } }, 80, AUJ).source;
    expect(avec("2026-12-14")).toBe("whoop");
    expect(avec("2026-12-13")).toBe("formule");
  });
  it("avant 18 ans, aucun déficit, même choisi avec le coach", () => {
    const p: Profil = { ...PROFIL, age: 17, rythme: "rapide" };
    const plan = calculerPlan(p, 80, AUJ);
    expect(plan.detail.ecart).toBe(0);
    expect(plan.alertes[0]).toContain("Avant 18 ans");
    expect(calculerPlan({ ...p, cibleChoisie: { kcal: 1500, date: AUJ } }, 80, AUJ).cible).toBe(plan.cible);
    expect(calculerPlan({ ...p, age: 18 }, 80, AUJ).detail.ecart).toBe(-750);
  });
  it("jamais sous 1 500 kcal (homme) ou 1 200 kcal (femme)", () => {
    const petit: Profil = { ...PROFIL, taille: 150, poids: 45, poidsVise: 40, sport: "0", age: 70, rythme: "rapide" };
    expect(calculerPlan(petit, 45, AUJ).cible).toBe(1500);
    expect(calculerPlan({ ...petit, sexe: "femme" }, 45, AUJ).cible).toBe(1200);
    expect(calculerPlan({ ...petit, cibleChoisie: { kcal: 900, date: AUJ } }, 45, AUJ).cible).toBe(1500);
  });
  it("le poids visé est atteint pile au bon poids, pas avant", () => {
    const masse: Profil = { ...PROFIL, objectif: "masse", poidsVise: 84 };
    expect([83.95, 84, 84.1].map((kg) => poidsViseAtteint(masse, kg))).toEqual([false, true, true]);
    expect([74.05, 74, 73.9].map((kg) => poidsViseAtteint(PROFIL, kg))).toEqual([false, true, true]);
    expect(calculerPlan(PROFIL, 74, AUJ).detail.ecart).toBe(0);
  });
  it("il faut 10 jours bien notés sur 14 pour proposer un ajustement", () => {
    const avecJours = (n: number): Donnees => ({
      profil: PROFIL, aliments: [], derniereProposition: null,
      pesees: [{ date: ajouterJours(AUJ, -14), kg: 80 }, { date: AUJ, kg: 80 }],
      journal: Object.fromEntries(Array.from({ length: n }, (_, i) => [ajouterJours(AUJ, -i - 1), {
        dejeuner: [{ alimentId: "c9104", mange: 1000 }], diner: [{ alimentId: "c9104", mange: 1000 }],
      }])),
    });
    expect(propositionAjustement(avecJours(9), AUJ)).toBeNull();
    expect(propositionAjustement(avecJours(10), AUJ)).not.toBeNull();
    expect(propositionAjustement({ ...avecJours(10), derniereProposition: ajouterJours(AUJ, -6) }, AUJ)).toBeNull();
    expect(propositionAjustement({ ...avecJours(10), pesees: [] }, AUJ)).toBeNull();
  });
  it("à minuit, le jour dépend du fuseau donné, pas du serveur", () => {
    const instant = new Date("2026-12-31T23:30:00Z");
    expect(momentLocal(instant, "Europe/Paris")).toEqual({ jour: "2027-01-01", heure: 0 });
    expect(momentLocal(instant, "UTC")).toEqual({ jour: "2026-12-31", heure: 23 });
    expect(momentLocal(instant, "America/New_York")).toEqual({ jour: "2026-12-31", heure: 18 });
  });
});
