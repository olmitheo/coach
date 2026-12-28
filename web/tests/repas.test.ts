import { describe, expect, it } from "vitest";
import { ALIMENTS_LISTE, portionsPour } from "@/lib/aliments/catalogue";
import { ajouterJours } from "@/lib/calculs/dates";
import { libelleJour, ordreSuivant, poserLigne, rangerJournal, retirerLigne, type LigneCompte } from "@/lib/calculs/journal";
import { grammesDe, texteInfo, texteMacros, textePortion, texteValeurs } from "@/lib/calculs/textes-repas";
import type { LigneRepas } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { ALIMENTS_INVENTES } from "./profils-inventes";

const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };
const TOUS = [...ALIMENTS_LISTE, ...ALIMENTS_INVENTES];
const etat = { aliments: ALIMENTS_INVENTES, poidsUnites: { "c22000|oeuf": 60 } };
const sansBalises = `((html) => html.replace(/<[^>]*>/g, "").replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"))`;

describe("mêmes textes que l'ancienne appli", () => {
  it("le jour affiché", () => {
    for (let n = -400; n <= 30; n += 1) {
      const cle = ajouterJours(MOMENT.jour, n);
      const attendu = (ancien.calculer({}, MOMENT, "libelleJour(args)", cle) as string).replace("Aujourd'hui", "Aujourd’hui");
      memeResultat(cle, attendu, libelleJour(cle, MOMENT.jour));
    }
  });

  it(`sous chacun des ${TOUS.length} aliments`, () => {
    const lignes: Omit<LigneRepas, "alimentId">[] = [
      { mange: 180, prevu: null }, { mange: 0.5, prevu: null, portion: "1 pincée" }, { mange: null, prevu: 150 }, { mange: null, prevu: null },
      { mange: 0, prevu: null }, { mange: 200, prevu: 150 }, { mange: 90, prevu: 150 }, { mange: 150, prevu: 150 },
    ];
    for (const a of TOUS) {
      const args = lignes.map((l) => ({ ...l, alimentId: a.id }));
      memeResultat(a.nom, ancien.calculer(etat, MOMENT, `[args.map((l) => ${sansBalises}(texteInfo(l))), texteMacros(nutriments(trouverAliment(args[0].alimentId), 180)),
        ${sansBalises}(boutonAliment(trouverAliment(args[0].alimentId)).match(/<span class="discret">([^<]*)<\\/span><\\/button>/)[1])]`, args),
      [args.map((l) => texteInfo(l, a)), texteMacros({ kcal: 0, p: a.p * 1.8, g: a.g * 1.8, l: a.l * 1.8 }), texteValeurs(a, etat.poidsUnites)]);
    }
  });

  it("un aliment supprimé du compte n'a pas de texte", () => expect(texteInfo({ alimentId: "x", mange: 10 }, undefined)).toBe(""));

  it("unités et grammes", () => {
    const oeuf = ALIMENTS_LISTE.find((a) => a.id === "c22000")!;
    const [unite] = portionsPour(oeuf, etat.poidsUnites);
    expect([grammesDe(3, oeuf, unite), textePortion(3, unite), grammesDe(62.55, oeuf, null), textePortion(62, null)]).toEqual([180, "3 œufs", 62.6, null]);
    const boisson = ALIMENTS_LISTE.find((a) => a.boisson && a.boisson !== 1)!;
    expect(grammesDe(100, boisson, null)).toBe(Math.round(100 * boisson.boisson! * 10) / 10);
  });
});

describe("ranger le journal", () => {
  const ligne = (id: string, plus: Partial<LigneCompte> = {}): LigneCompte =>
    ({ id, jour: "2026-12-28", repas: "diner", ordre: 0, aliment_id: "c9104", mange: 100, prevu: null, portion: null, ...plus });
  const ids = (j: ReturnType<typeof rangerJournal>) => Object.fromEntries(Object.entries(j).map(([jour, r]) => [jour, Object.fromEntries(Object.entries(r).map(([n, l]) => [n, l.map((x) => x.id)]))]));

  it("par jour, par repas, dans l'ordre", () => {
    const j = rangerJournal([ligne("b", { ordre: 1 }), ligne("c", { ordre: 0 }), ligne("a", { ordre: 1 }), ligne("d", { jour: "2026-12-27", repas: "collation" })]);
    expect(ids(j)).toEqual({ "2026-12-28": { diner: ["c", "a", "b"] }, "2026-12-27": { collation: ["d"] } });
    expect(ordreSuivant(j["2026-12-28"].diner!)).toBe(2);
    expect(ordreSuivant([])).toBe(0);
  });

  it("remplacer garde la place ; retirer ne laisse ni repas ni jour vide ; rien n'est modifié sur place", () => {
    const depart = rangerJournal([ligne("a"), ligne("b", { ordre: 1 }), ligne("d", { jour: "2026-12-27" })]);
    const avant = JSON.stringify(depart);
    const corrige = poserLigne(depart, ligne("a", { mange: 50 }));
    expect(corrige["2026-12-28"].diner!.map((l) => [l.id, l.mange])).toEqual([["a", 50], ["b", 100]]);
    expect(ids(retirerLigne(depart, "d"))).toEqual({ "2026-12-28": { diner: ["a", "b"] } });
    expect(retirerLigne(depart, "inconnue")).toBe(depart);
    expect(JSON.stringify(depart)).toBe(avant);
  });
});
