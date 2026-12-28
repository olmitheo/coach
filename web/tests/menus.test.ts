import { describe, expect, it } from "vitest";
import { trouverAliment } from "@/lib/aliments/catalogue";
import { planDuJour } from "@/lib/calculs/calories";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { REPAS } from "@/lib/calculs/repas";
import { formeMenus } from "@/lib/formes/menus";
import { lire } from "@/lib/formes/commun";
import { lireAllergies, VOCABULAIRE_ALLERGIES } from "@/lib/menus/allergies";
import { completerMenus, kcalLignes, MODES_MENUS, repasPrevu } from "@/lib/menus/base";
import { propositionsMenus } from "@/lib/menus/bilan";
import { articlePris, listeCourses, texteCourses } from "@/lib/menus/courses";
import { exclusionsMenus, recettePermise, texteExclusions } from "@/lib/menus/exclusions";
import { alimentsPlacard, platsAvecPlacard, repasAProposer } from "@/lib/menus/placard";
import { RECETTE_PAR_ID, RECETTES } from "@/lib/menus/recettes";
import { changerModeMenus, ideesPourChanger, lignesDuRepas, majMenus, noterLignePrevue, recalculerMenus } from "@/lib/menus/semaine";
import type { DonneesMenus, Profil } from "@/lib/types";
import { AncienMoteur, hasardFixe, memeResultat, type Moment } from "./ancien-moteur";
import { avancer, inventerMenus, REFUS_PAREILS } from "./menus-inventes";
import { ALIMENTS_INVENTES } from "./profils-inventes";

const PARIS = process.env.TZ === "Europe/Paris";
const NOMBRE = PARIS ? 2000 : 700;
const ancien = new AncienMoteur();
const M = { jour: "2026-12-28", heure: 9 };

// Les mots d'allergie compris pareil par les deux applis. Les autres : menus-allergies.test.ts.
const lireAncien = (mots: string[]) => ancien.calculer({ profil: {} }, M, "args.map((m) => { etat.profil.coachNotes = { allergies: m }; const e = exclusionsMenus(); return [[...e.ids].sort().join(), e.allergiesInconnues.length]; })", mots) as [string, number][];
const TOUS = [...VOCABULAIRE_ALLERGIES.flatMap(([ecrits]) => ecrits), "sulfites", "xyz"];
const AVANT = lireAncien(TOUS);
const PAREILS = TOUS.filter((m, i) => { const a = lireAllergies(m); return AVANT[i][0] === [...a.ids].sort().join() && AVANT[i][1] === a.inconnues.length; });

const quand = (m: Moment, graine: number) => ({ ...m, hasard: hasardFixe(graine) });

function comparerTout(nom: string, d: DonneesMenus, m: Moment, g: number): void {
  const auj = m.jour;
  const lundi = lundiDe(auj);
  const avant = JSON.stringify(d);
  const repas = REPAS[g % 4].id;
  const genre = g % 2 ? "vite" : "cuisiner";
  const jour = ajouterJours(auj, g % 3);
  // L'ancien texte est déjà codé pour le HTML : React s'en charge à l'affichage
  memeResultat(`${nom} : exclusions`, ancien.calculer(d, m, "(() => { const e = exclusionsMenus(); return [[...e.ids].sort(), e.inconnus, e.allergiesInconnues, RECETTES.filter(recettePermise).map((r) => r.id), texteExclusions().replaceAll('&#39;', String.fromCharCode(39))]; })()"),
    (() => { const e = exclusionsMenus(d.profil, d.aliments); return [[...e.ids].sort(), e.inconnus, e.allergiesInconnues, RECETTES.filter((r) => recettePermise(r, e)).map((r) => r.id), texteExclusions(d.profil, d.aliments)]; })());
  memeResultat(`${nom} : lignes et courses`, ancien.calculer(d, m, "[REPAS.map((r) => lignesDuRepas(cleDuJour(), r.id)), listeCourses(args), listeCourses(args).map((x) => texteCourses(x.a, x.g))]", lundi),
    [REPAS.map((r) => lignesDuRepas(d, auj, r.id)), listeCourses(d.menus, lundi), listeCourses(d.menus, lundi).map((x) => texteCourses(d, x.a, x.g))]);
  memeResultat(`${nom} : bilan`, ancien.calculer(d, m, "propositionsMenus()"), propositionsMenus(d, auj));
  memeResultat(`${nom} : placard`, ancien.calculer(d, m, "[kcalPourRepas(args).reste, platsAvecPlacard(args)]", repas), (() => { const x = platsAvecPlacard(d, quand(m, 1), repas); return [x.reste, x.plats]; })());
  // Écrit dans les boutons de l'ancien écran : recopié ici
  memeResultat(`${nom} : repas proposé`, ancien.calculer(d, m, `(() => { const auj = cleDuJour(), heure = new Date().getHours(); const libres = REPAS.filter((r) => !repasEntame(auj, r.id));
    return (libres.find((r) => heure < FIN_REPAS[r.id] && !journalDuJour(auj)[r.id].length) || libres[libres.length - 1] || {}).id || null; })()`), repasAProposer(d, quand(m, 1)));
  memeResultat(`${nom} : changer`, ancien.calculer(d, m, `(() => { const [cle, repasId, genre] = args; const prevu = repasPrevu(cle, repasId); const m = prevu || { k: Math.round(planDuJour().cible * PART_REPAS[repasId]) };
    return { k: m.k, plats: platsDeRechange(cle, repasId, repasId === 'collation' ? null : genre).map((r) => ({ r, lignes: quantitesRecette(r, m.k) })).filter((p) => Math.abs(kcalLignes(p.lignes) - m.k) <= Math.max(60, m.k * 0.12)).slice(0, 3) }; })()`, [jour, repas, genre], g),
  ideesPourChanger(d, quand(m, g), jour, repas, genre));
  memeResultat(`${nom} : recalcul`, ancien.calculer(d, m, "(recalculerMenus(), etat.menus)"), recalculerMenus(d, quand(m, 1)));
  const mode = (["routine", "mixte", "variete", "sans"] as const)[g % 4];
  memeResultat(`${nom} : réglage`, ancien.calculer(d, m, "(changerModeMenus(args), etat.menus)", mode, g), changerModeMenus(d, quand(m, g), mode));
  expect(JSON.stringify(d), "les données reçues ne changent pas").toBe(avant);
}

describe("menus : mêmes résultats que l'ancienne appli", () => {
  it("recettes, réglages et aliments du placard", () => {
    memeResultat("recettes", ancien.calculer({}, M, "[RECETTES, MODES_MENUS]"), [RECETTES, MODES_MENUS]);
    memeResultat("placard", ancien.calculer({ aliments: ALIMENTS_INVENTES }, M, "alimentsPlacard()"), alimentsPlacard(ALIMENTS_INVENTES));
    for (const [pris, voulu] of [[undefined, 100], [0, 5], [89, 100], [90, 100], [45, 50], [40, 50], [39, 50], [1, 8], [899, 1000], [900, 1000]] as const) memeResultat("pris", ancien.calculer({}, M, "articlePris(args[0] === null ? undefined : args[0], args[1])", [pris ?? null, voulu]), articlePris(pris, voulu));
  });

  it("les refus utilisés pour comparer sont compris pareil. Les autres : menus-refus.test.ts", () => {
    expect(PAREILS.length).toBeGreaterThan(50);
    for (const refus of REFUS_PAREILS) {
      const p = { coachNotes: { refus } } as Profil;
      memeResultat(refus, ancien.calculer({ profil: p, aliments: ALIMENTS_INVENTES }, M, "(() => { const e = exclusionsMenus(); return [[...e.ids].sort(), e.inconnus]; })()"), (() => { const e = exclusionsMenus(p, ALIMENTS_INVENTES); return [[...e.ids].sort(), e.inconnus]; })());
    }
  });

  it(`${NOMBRE} personnes inventées, puis quelques jours plus tard`, () => {
    const vus = { semaine: 0, dimanche: 0, remplace: 0, rien: 0, bilan: 0, placard: 0, courses: 0 };
    for (let g = 1; g <= NOMBRE; g += 1) {
      let { donnees: d, moment: m } = inventerMenus(g, PAREILS);
      const { de } = inventerMenus(g, PAREILS);
      for (const etape of ["début", "suite"]) {
        const nom = `${etape} ${g}`;
        const avant = JSON.stringify(d);
        const maj = majMenus(d, quand(m, g));
        memeResultat(`${nom} : semaine`, ancien.calculer(d, m, "[majMenus(), etat.menus]", null, g), [maj.change, maj.menus]);
        expect(JSON.stringify(d), "les données reçues ne changent pas").toBe(avant);
        const lundi = lundiDe(m.jour);
        if (etape === "suite" && maj.change && d.menus.semaines[lundi]) vus.remplace += 1;
        if (maj.menus.semaines[ajouterJours(lundi, 7)]) vus.dimanche += 1;
        if (Object.values(maj.menus.semaines[lundi] ?? {}).some((j) => !Object.keys(j.repas).length)) vus.rien += 1;
        if (maj.menus.semaines[lundi]) vus.semaine += 1;
        d = { ...d, menus: maj.menus };
        if (propositionsMenus(d, m.jour).length) vus.bilan += 1;
        if (platsAvecPlacard(d, quand(m, 1), "diner").plats.length) vus.placard += 1;
        if (listeCourses(d.menus, lundi).length) vus.courses += 1;
        if (etape === "début" || g % 3 === 0) comparerTout(nom, d, m, g);
        if (etape === "début") ({ donnees: d, moment: m } = avancer(de, d, m));
      }
    }
    for (const [cas, combien] of Object.entries(vus)) expect(combien, cas).toBeGreaterThan(20);
  }, 60_000);
});

describe("menus : règles vérifiées à part, sans l'ancien code", () => {
  // Écrit à la main, d'après le nom des ingrédients
  const INTERDITS: Record<string, RegExp> = {
    gluten: /avoine|muesli|pain|pâtes|tortilla|boulgour|sauce soja|semoule|béchamel/i,
    froment: /avoine|muesli|pain|pâtes|tortilla|boulgour|sauce soja|semoule|béchamel/i,
    lactose: /lait demi|skyr|beurre doux|yaourt|fromage blanc|parmesan|emmental|feta|petit-suisse|béchamel|crème|mozzarella/i,
    "fruits secs": /amande|muesli|cacahuète/i, arachide: /cacahuète|muesli/i, œuf: /^œuf/i, poisson: /saumon|thon|cabillaud/i, crevettes: /crevette/i, soja: /soja|tofu/i,
    "fruits rouges": /framboise|myrtille|muesli/i,
  };
  it("jamais un ingrédient d'une allergie reconnue : menus, échanges et placard", () => {
    let plats = 0;
    for (let g = 1; g <= 600; g += 1) {
      const { donnees: d, moment: m } = inventerMenus(g, ["xyz"]);
      const mots = Object.keys(INTERDITS);
      const choisis = [mots[g % mots.length], mots[(g * 7) % mots.length]];
      // Les menus existent déjà quand l'allergie est ajoutée : ils doivent être refaits
      d.profil.coachNotes = {};
      if (g % 2) d.menus = majMenus(d, quand(m, g)).menus;
      d.profil.coachNotes = { allergies: choisis.join(", ") };
      d.menus = majMenus(d, quand(m, g + 1)).menus;
      const verifier = (a: string) => { plats += 1; for (const mot of choisis) expect(trouverAliment(a)?.nom, `${mot} (${g})`).not.toMatch(INTERDITS[mot]); };
      Object.values(d.menus.semaines).forEach((s) => Object.entries(s).forEach(([cle, j]) => { if (cle >= m.jour) Object.values(j.repas).forEach((x) => RECETTE_PAR_ID.get(x.r)?.ingredients.forEach(([a]) => verifier(a))); }));
      listeCourses(d.menus, ajouterJours(lundiDe(m.jour), 7)).forEach((x) => verifier(x.a));
      REPAS.forEach((r) => {
        ideesPourChanger(d, quand(m, g), m.jour, r.id, "vite").plats.forEach((p) => p.lignes.forEach((l) => verifier(l.a)));
        platsAvecPlacard(d, quand(m, g), r.id).plats.forEach((p) => p.lignes.forEach((l) => verifier(l.a)));
      });
    }
    expect(plats).toBeGreaterThan(5000);
  });

  it("jamais le même plat deux jours de suite, et des journées complètes proches de l'objectif", () => {
    let jours = 0;
    let proches = 0;
    for (let g = 1; g <= 600; g += 1) {
      const { donnees: d, moment: m } = inventerMenus(g, ["xyz"]);
      d.profil.coachNotes = {};
      d.menus.ajust = {};
      const { menus } = majMenus(d, quand(m, g));
      const { cible } = planDuJour(d, m.jour);
      const plats = (cle: string) => Object.values(menus.semaines[lundiDe(cle)]?.[cle]?.repas ?? {}).map((x) => x.r);
      Object.values(menus.semaines).forEach((s) => Object.keys(s).forEach((cle) => {
        const hier = plats(ajouterJours(cle, -1));
        plats(cle).forEach((r) => expect(hier, `${r} ${cle}`).not.toContain(r));
        if (REPAS.some((r) => !repasPrevu(menus, cle, r.id))) return;
        jours += 1;
        const kcal = REPAS.reduce((t, r) => t + kcalLignes(repasPrevu(menus, cle, r.id)?.lignes ?? []), 0);
        if (Math.abs(kcal - cible) <= cible * 0.1) proches += 1;
      }));
    }
    expect(jours).toBeGreaterThan(500);
    expect(proches / jours).toBeGreaterThan(0.95);
  });

  it("noter une ligne prévue, menus vides, formes Zod", () => {
    const { donnees: d, moment: m } = inventerMenus(2, ["xyz"]);
    d.profil.coachNotes = {};
    d.menus = completerMenus({ mode: "mixte" });
    const { menus } = majMenus(d, { jour: "2026-12-28", heure: 6, hasard: hasardFixe(3) });
    const plat = repasPrevu(menus, "2026-12-29", "diner");
    const l = plat?.lignes[0];
    expect(l && noterLignePrevue(menus, "2026-12-29", "diner", l.a, 50)).toEqual({ recette: plat?.r, ligne: { id: `m-2026-12-29-diner-${l?.a}`, alimentId: l?.a, mange: 50, prevu: l?.g } });
    expect(noterLignePrevue(menus, "2026-12-29", "diner", "inconnu", 50)).toBeNull();
    for (let g = 1; g <= 200; g += 1) {
      const x = inventerMenus(g, ["xyz"]);
      const fait = majMenus(x.donnees, quand(x.moment, g)).menus;
      expect(lire(formeMenus, fait)).toEqual({ ok: true, donnees: fait });
    }
    expect(lire(formeMenus, { mode: "secret" })).toEqual({ ok: false, erreurs: ["mode : invalid_value"] });
    expect(m.jour).toBeTruthy();
  });
});
