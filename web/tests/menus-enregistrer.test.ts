import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { rangerJournal } from "@/lib/calculs/journal";
import { rangerMenus, type LignesMenus } from "@/lib/calculs/ranger-menus";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { preparer } from "@/lib/donnees/envoyer";
import { formeModification } from "@/lib/formes/modifications";
import { appliquer, discrete, type DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import type { Entree } from "@/lib/horsligne/base";
import { completerMenus, repasPrevu } from "@/lib/menus/base";
import { propositionsMenus } from "@/lib/menus/bilan";
import { articlePris, listeCourses } from "@/lib/menus/courses";
import { demandeAvis, demandeCourse, demandeMaison, demandePlat, demandesAjuster, demandesAuto, demandesCommePrevu, demandesQuantite, demandesRemettre, demandesRetirer, demandesStyle, lignesAffichees } from "@/lib/menus/demandes";
import { hasardDe } from "@/lib/menus/hasard";
import { platsAvecPlacard } from "@/lib/menus/placard";
import { changerModeMenus, majMenus, recalculerMenus } from "@/lib/menus/semaine";
import { SPORT_VIDE } from "@/lib/sport/ranger-sport";
import type { DonneesMenus, Profil } from "@/lib/types";

const COMPTE = "11111111-1111-4111-8111-111111111111";
const JOUR = "2026-12-30"; // un mercredi
const profil: Profil = { sexe: "homme", age: 30, taille: 180, poids: 85, objectif: "maintien", rythme: "normal", travail: "assis", sport: "0" };
const moment = () => ({ jour: JOUR, heure: 6, hasard: hasardDe("essai") }); // un hasard neuf à chaque fois
const VIDE: DonneesProfil = {
  compte: COMPTE, lueLe: "2026-12-30T05:00:00.000Z", profil, pesees: [], flamme: null, bilanVu: null, derniereProposition: null, garde: {}, whoop: [], whoopEtat: null, depart: null, perso: [], journal: {}, journalDepuis: "2026-11-01",
  creatine: { suivie: false, jours: [] }, poidsUnites: {}, recents: [], plats: [], favoris: [], menus: completerMenus(), menusLe: {}, sport: SPORT_VIDE,
};
const pourMenus = (d: DonneesProfil): DonneesMenus => ({ profil, pesees: [], aliments: d.perso, poidsUnites: d.poidsUnites, journal: d.journal, menus: d.menus });

/** Enregistre comme l'appli : la forme est contrôlée, puis l'écran l'applique */
let heure = Date.parse("2026-12-30T06:00:00.000Z");
function faire(d: DonneesProfil, demandes: DemandeHorsLigne[]): DonneesProfil {
  const file = preparer(demandes, new Date((heure += 1000))).map((m, numero): Entree => {
    const lue = formeModification.safeParse(m);
    expect(lue.error?.issues ?? []).toEqual([]);
    expect(lue.data).toEqual(m); // rien n'est perdu en route
    return { numero, compte: COMPTE, modification: m, etat: "attente" };
  });
  return appliquer(d, file);
}
const preparerSemaine = (d: DonneesProfil) => {
  const { menus } = majMenus(pourMenus(d), moment());
  return faire(d, demandesAuto(d.menus, menus, d.menusLe, JOUR));
};
const depart = preparerSemaine(VIDE);
const plat = (d: DonneesProfil, jour = JOUR) => repasPrevu(d.menus, jour, "diner");

describe("la semaine préparée par l'appli", () => {
  it("enregistrée puis relue : la même, et plus rien à faire", () => {
    const { menus } = majMenus(pourMenus(VIDE), moment());
    expect(depart.menus.semaines).toEqual(menus.semaines);
    expect(Object.keys(menus.semaines[lundiDe(JOUR)])).toHaveLength(5);
    expect(majMenus(pourMenus(depart), moment()).change).toBe(false);
  });
  it("le même hasard donne les mêmes plats, un autre en donne d'autres", () => {
    const avec = (graine: string) => majMenus(pourMenus(VIDE), { ...moment(), hasard: hasardDe(graine) }).menus;
    expect(avec("a")).toEqual(avec("a"));
    expect(avec("a")).not.toEqual(avec("b"));
    const h = hasardDe("x");
    const tirages = Array.from({ length: 4000 }, h);
    expect(Math.min(...tirages)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tirages)).toBeLessThan(1);
    expect(tirages.reduce((a, b) => a + b, 0) / 4000).toBeCloseTo(0.5, 1);
  });
  it("une allergie ajoutée : seuls les jours touchés changent, datés juste après leur version", () => {
    const d = pourMenus(depart);
    const { menus } = majMenus({ ...d, profil: { ...profil, coachNotes: { allergies: "lactose, gluten" } } }, moment());
    const demandes = demandesAuto(depart.menus, menus, depart.menusLe, JOUR);
    expect(demandes.length).toBeGreaterThan(0);
    for (const x of demandes) expect(x).toMatchObject({ action: "ajuster", quand: new Date(Date.parse(depart.menusLe[x.cle]) + 1).toISOString() });
    expect(faire(depart, demandes).menus.semaines).toEqual(menus.semaines);
  });
  it("les jours passés ne sont jamais réécrits", () => {
    const hier = ajouterJours(JOUR, -1);
    const menus = { ...depart.menus, semaines: { [lundiDe(hier)]: { ...depart.menus.semaines[lundiDe(hier)], [hier]: { cible: 1, repas: {} } } } };
    expect(demandesAuto(completerMenus(), menus, {}, JOUR).map((x) => x.cle)).not.toContain(hier);
  });
  it("un nouveau style refait les jours à partir de demain", () => {
    const apres = changerModeMenus(pourMenus(depart), { ...moment(), hasard: hasardDe("autre") }, "routine");
    const demandes = demandesStyle(depart.menus, apres, "routine", JOUR);
    expect(demandes[0]).toEqual({ table: "profils", action: "poser", cle: "styleMenus", valeur: "routine" });
    expect(demandes.map((x) => x.cle)).not.toContain(JOUR);
    expect(faire(depart, demandes).menus).toEqual(apres);
  });
});

describe("noter un repas prévu", () => {
  it("« mangé comme prévu » : tout est dans le journal, une seule fois", () => {
    const d = faire(depart, demandesCommePrevu(pourMenus(depart), JOUR, "diner"));
    const p = plat(depart);
    expect(d.journal[JOUR].diner?.map((l) => [l.alimentId, l.mange, l.prevu])).toEqual(p?.lignes.map((l) => [l.a, l.g, l.g]));
    expect(d.menus.mange[p?.r ?? ""]).toBe(JOUR);
    expect(demandesCommePrevu(pourMenus(d), JOUR, "diner")).toEqual([]);
    expect(lignesAffichees(pourMenus(d), JOUR, "diner").every((l) => l.notee)).toBe(true);
  });
  it("une quantité tapée, corrigée, puis effacée : l'aliment redevient prévu", () => {
    const [l] = lignesAffichees(pourMenus(depart), JOUR, "diner");
    expect([l.notee, l.mange]).toEqual([false, null]);
    expect(demandesQuantite(depart.menus, JOUR, "diner", l, null)).toEqual([]);
    const noter = demandesQuantite(depart.menus, JOUR, "diner", l, 50);
    expect(noter.map((x) => [x.table, x.action])).toEqual([["lignes_repas", "poser"], ["menus_recettes", "poser"]]);
    let d = faire(depart, noter);
    const premiere = () => lignesAffichees(pourMenus(d), JOUR, "diner")[0];
    expect(premiere()).toMatchObject({ id: l.id, notee: true, mange: 50, prevu: l.prevu });
    d = faire(d, demandesQuantite(d.menus, JOUR, "diner", premiere(), 70));
    expect(premiere().mange).toBe(70);
    d = faire(d, demandesQuantite(d.menus, JOUR, "diner", premiere(), null));
    expect(premiere()).toEqual(l);
  });
  it("retirer un aliment du menu, noté ou non, puis annuler", () => {
    for (const d of [depart, faire(depart, demandesCommePrevu(pourMenus(depart), JOUR, "diner"))]) {
      const l = lignesAffichees(pourMenus(d), JOUR, "diner")[1];
      const sans = faire(d, demandesRetirer(d.menus, JOUR, "diner", l));
      expect(lignesAffichees(pourMenus(sans), JOUR, "diner").map((x) => x.id)).not.toContain(l.id);
      expect(plat(sans)?.sans).toEqual([l.alimentId]);
      const remis = faire(sans, demandesRemettre(JOUR, "diner", l, d.menus.semaines[lundiDe(JOUR)][JOUR]));
      expect(lignesAffichees(pourMenus(remis), JOUR, "diner")).toEqual(lignesAffichees(pourMenus(d), JOUR, "diner"));
    }
  });
  it("retirer le dernier aliment : plus de plat prévu", () => {
    let d = depart;
    for (const l of lignesAffichees(pourMenus(d), JOUR, "diner")) d = faire(d, demandesRetirer(d.menus, JOUR, "diner", l));
    expect(plat(d)).toBeNull();
  });
  it("un ajout hors menu garde l'ancien comportement", () => {
    const journal = rangerJournal([{ id: "x", jour: JOUR, repas: "diner", ordre: 0, aliment_id: "c9104", mange: 80, prevu: null, portion: "1 bol" }]);
    const l = lignesAffichees(pourMenus({ ...depart, journal }), JOUR, "diner").find((x) => x.id === "x");
    if (!l) throw new Error("ligne absente");
    expect(demandesQuantite(depart.menus, JOUR, "diner", l, null)).toMatchObject([{ action: "corriger", valeur: { mange: null, portion: null } }]);
    expect(demandesRetirer(depart.menus, JOUR, "diner", l)).toEqual([{ table: "lignes_repas", action: "supprimer", cle: "x" }]);
  });
});

describe("choisir", () => {
  it("un autre plat, puis plus rien : les autres repas ne bougent pas", () => {
    const nouveau = { r: "porridge", k: 700, lignes: [{ a: "c9104", g: 80 }] };
    const d = faire(depart, [demandePlat(depart.menus, JOUR, "diner", nouveau, 2000)]);
    expect(plat(d)).toEqual(nouveau);
    expect(repasPrevu(d.menus, JOUR, "dejeuner")).toEqual(repasPrevu(depart.menus, JOUR, "dejeuner"));
    expect(plat(faire(d, [demandePlat(d.menus, JOUR, "diner", null, 2000)]))).toBeNull();
  });
  it("un avis, le même encore une fois, et un avis ne touche pas la dernière fois", () => {
    let d = faire(depart, [demandeAvis(depart.menus, "dahl", -1), { table: "menus_recettes", action: "poser", cle: "dahl", valeur: { mange: JOUR } }]);
    expect([d.menus.avis.dahl, d.menus.mange.dahl]).toEqual([-1, JOUR]);
    d = faire(d, [demandeAvis(d.menus, "dahl", -1)]);
    expect([d.menus.avis.dahl, d.menus.mange.dahl]).toEqual([undefined, JOUR]);
  });
  it("placard, quantités corrigées et courses", () => {
    let d = faire(depart, [
      { table: "menus_aliments", action: "poser", cle: "c9104", valeur: { maison: true } },
      { table: "menus_aliments", action: "poser", cle: "c9104", valeur: { facteur: 1.2, jour: JOUR } },
      { table: "courses", action: "poser", cle: "2026-12-28|c9104", valeur: { grammes: 300 } },
    ]);
    expect([d.menus.placard, d.menus.ajust, d.menus.courses]).toEqual([["c9104"], { c9104: { f: 1.2, date: JOUR } }, { "2026-12-28": { c9104: 300 } }]);
    d = faire(d, [
      { table: "menus_aliments", action: "poser", cle: "c9104", valeur: { maison: false } },
      { table: "courses", action: "poser", cle: "2026-12-28|c9104", valeur: { grammes: 0 } },
    ]);
    expect([d.menus.placard, d.menus.courses]).toEqual([[], { "2026-12-28": {} }]);
  });
});

describe("courses, placard et bilan du dimanche", () => {
  const lundi = lundiDe(JOUR);
  it("changer un plat change la liste, sans décocher le reste", () => {
    const liste = listeCourses(depart.menus, lundi);
    let d = faire(depart, liste.map((x) => demandeCourse(lundi, x.a, x.g)));
    const aPrendre = () => listeCourses(d.menus, lundi).filter((x) => !articlePris(d.menus.courses[lundi][x.a], x.g)).map((x) => x.a);
    expect(aPrendre()).toEqual([]);
    d = faire(d, [demandePlat(d.menus, JOUR, "diner", { r: "porridge", k: 700, lignes: [{ a: "c9104", g: 9000 }] }, 2000)]);
    expect(aPrendre()).toEqual(["c9104"]);
    expect(faire(d, [demandeCourse(lundi, liste[0].a, 0)]).menus.courses[lundi]).not.toHaveProperty(liste[0].a);
  });
  it("un plat choisi avec le placard : gardé tel quel, même quand l'objectif change", () => {
    let d = depart;
    const tout = listeCourses(depart.menus, lundi).map((x) => x.a);
    d = faire(d, tout.map((a) => demandeMaison(a, true)));
    expect([...d.menus.placard].sort()).toEqual([...tout].sort());
    const [p] = platsAvecPlacard(pourMenus(d), moment(), "diner").plats;
    d = faire(d, [demandePlat(d.menus, JOUR, "diner", { r: p.r.id, k: 600, lignes: p.lignes, fixe: true }, 2000)]);
    const apres = majMenus({ ...pourMenus(d), profil: { ...profil, objectif: "perte" } }, moment());
    expect(apres.change).toBe(true);
    expect(repasPrevu(apres.menus, JOUR, "diner")?.lignes).toEqual(p.lignes);
  });
  describe("avec « Pas de menus »", () => {
    const sans = faire(VIDE, [{ table: "profils", action: "poser", cle: "styleMenus", valeur: "sans" }, demandeMaison("c9104", true)]);
    const choix = { r: "porridge", k: 600, lignes: [{ a: "c9104", g: 80 }], fixe: true };
    const choisi = faire(sans, [demandePlat(sans.menus, JOUR, "diner", choix, 2000)]);
    it("le plat du placard vaut pour ce jour-là, et les menus restent arrêtés", () => {
      expect(choisi.menus.mode).toBe("sans");
      expect(plat(choisi)).toMatchObject(choix);
      expect(Object.keys(choisi.menus.semaines[lundi])).toEqual([JOUR]);
      expect(majMenus(pourMenus(choisi), moment()).change).toBe(false); // aucun autre jour n'est préparé, même plus tard
      expect(majMenus(pourMenus(choisi), { ...moment(), jour: ajouterJours(JOUR, 7) }).change).toBe(false);
    });
    it("il se note « comme prévu », puis se retire", () => {
      const mange = faire(choisi, demandesCommePrevu(pourMenus(choisi), JOUR, "diner"));
      expect(mange.journal[JOUR].diner?.map((l) => [l.alimentId, l.mange])).toEqual([["c9104", 80]]);
      expect(plat(faire(choisi, [demandePlat(choisi.menus, JOUR, "diner", null, 2000)]))).toBeNull();
    });
    it("les plats d'avant l'arrêt restent cachés", () => {
      const arrete = faire(depart, [{ table: "profils", action: "poser", cle: "styleMenus", valeur: "sans" }]);
      const d = faire(arrete, [demandePlat(arrete.menus, JOUR, "diner", choix, 2000)]);
      expect(plat(d)?.r).toBe("porridge");
      expect(repasPrevu(d.menus, JOUR, "dejeuner")).toBeNull();
      expect(plat(d, ajouterJours(JOUR, 1))).toBeNull();
    });
    it("une allergie ajoutée ensuite retire le plat, sans en proposer un autre", () => {
      const { change, menus } = majMenus({ ...pourMenus(choisi), profil: { ...profil, coachNotes: { allergies: "gluten, lactose" } } }, moment());
      expect([change, menus.mode, repasPrevu(menus, JOUR, "diner")]).toEqual([true, "sans", null]);
      expect(plat(faire(choisi, demandesAuto(choisi.menus, menus, choisi.menusLe, JOUR)))).toBeNull();
    });
    it("réactiver les menus prépare tous les jours à partir de demain", () => {
      const apres = changerModeMenus(pourMenus(choisi), moment(), "mixte");
      const d = faire(choisi, demandesStyle(choisi.menus, apres, "mixte", JOUR));
      expect(Object.keys(d.menus.semaines[lundi])).toHaveLength(5);
      expect(plat(d)?.r).toBe("porridge");
    });
  });
  it("« Ajuster » corrige les jours à venir ; « Non » ne change rien et ne redemande pas", () => {
    const [l] = depart.menus.semaines[lundi][JOUR].repas.dejeuner?.lignes ?? [];
    if (!l) throw new Error("pas de déjeuner");
    const journal = rangerJournal([1, 2, 3, 4].map((n) => {
      const jour = ajouterJours(JOUR, -n);
      return { id: `m-${jour}-dejeuner-${l.a}`, jour, repas: "dejeuner", ordre: 0, aliment_id: l.a, mange: l.g * 1.4, prevu: l.g, portion: null };
    }));
    const d = { ...depart, journal };
    const [x] = propositionsMenus(pourMenus(d), JOUR);
    expect(x).toMatchObject({ a: l.a, fois: 4, plus: true });
    const oui = faire(d, demandesAjuster(pourMenus(d), moment(), x, true));
    expect(oui.menus.ajust[l.a]).toEqual({ f: 1.4, date: JOUR });
    expect(oui.menus.semaines).toEqual(recalculerMenus({ ...pourMenus(d), menus: { ...d.menus, ajust: oui.menus.ajust } }, moment()).semaines);
    expect(oui.menus.semaines).not.toEqual(d.menus.semaines);
    const non = faire(d, demandesAjuster(pourMenus(d), moment(), x, false));
    expect([non.menus.ajust[l.a].f, non.menus.semaines]).toEqual([1, d.menus.semaines]);
    for (const reponse of [oui, non]) expect(propositionsMenus(pourMenus(reponse), JOUR)).toEqual([]);
  });
});

it("ce que l'appli note toute seule ne s'annonce pas", () => {
  const [auto] = preparer(demandesAuto(completerMenus(), depart.menus, {}, JOUR), new Date());
  const [main, mange, avis] = preparer([demandePlat(depart.menus, JOUR, "diner", null, 0), { table: "menus_recettes", action: "poser", cle: "dahl", valeur: { mange: JOUR } }, demandeAvis(depart.menus, "dahl", 1)], new Date());
  expect([auto, main, mange, avis].map(discrete)).toEqual([true, false, true, false]);
});

it("les lignes de la base donnent la même chose que l'ancienne case du profil", () => {
  const lignes: LignesMenus = {
    mode: "variete", coursesVues: "2026-12-28",
    jours: [{ jour: "2026-12-27", donnees: { cible: 1, repas: {} } }, { jour: "2026-12-28", donnees: { cible: 2, repas: {} } }],
    recettes: [{ recette: "a", avis: 1, mange_le: null }, { recette: "b", avis: 0, mange_le: "2026-12-20" }, { recette: "c", avis: -1, mange_le: "2026-12-21" }],
    aliments: [{ aliment_id: "x", maison: true, facteur: 1.5, facteur_jour: "2026-12-20" }, { aliment_id: "y", maison: false, facteur: null, facteur_jour: null }],
    courses: [{ lundi: "2026-12-28", aliment_id: "x", grammes: 10 }, { lundi: "2026-12-28", aliment_id: "y", grammes: 0 }],
  };
  expect(rangerMenus(lignes)).toEqual({
    mode: "variete", coursesVues: "2026-12-28",
    semaines: { "2026-12-21": { "2026-12-27": { cible: 1, repas: {} } }, "2026-12-28": { "2026-12-28": { cible: 2, repas: {} } } },
    avis: { a: 1, c: -1 }, mange: { b: "2026-12-20", c: "2026-12-21" }, ajust: { x: { f: 1.5, date: "2026-12-20" } }, placard: ["x"], courses: { "2026-12-28": { x: 10 } },
  });
  expect(rangerMenus({ jours: [], recettes: [], aliments: [], courses: [] })).toEqual(completerMenus());
});
