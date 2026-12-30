import { describe, expect, it } from "vitest";
import { lundiDe } from "@/lib/calculs/dates";
import { preparer } from "@/lib/donnees/envoyer";
import { formeModification } from "@/lib/formes/modifications";
import { majSemaines } from "@/lib/sport/demandes";
import { besoinTest, EXERCICES_REFERENCE } from "@/lib/sport/references";
import { apercuReferences, avecReglages, demandesReferences, lireReferences, textePreferences, textesReferences, type TextesReferences } from "@/lib/sport/reglages";
import { dateReferences, donneesSport, type LigneReference, SPORT_VIDE } from "@/lib/sport/ranger-sport";
import { planDeLaSemaine, reorganiser } from "@/lib/sport/semaine";
import type { DonneesSport, NiveauSport } from "@/lib/types";
import { AncienMoteur } from "./ancien-moteur";
import { De } from "./profils-inventes";
import { inventerSportif } from "./sport-invente";

// Les réglages du sport, comparés à ceux de l'ancienne appli (js/ecran-sport.js).

const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-30", heure: 10 };
const NIVEAUX: NiveauSport[] = ["debutant", "pratique", "habitue"];
/** Du plus propre au plus tordu */
function inventerTextes(de: De): TextesReferences {
  const t: TextesReferences = {
    facile: de.parmi(["", "", "5:45", "6'10", " 5:05 ", "545", "1:10", "14:00", "abc"]),
    temps5: de.parmi(["", "", "25:30", "22:05", "1:05:00", "5", "9:00"]),
    temps10: de.parmi(["", "", "52:40", "1:02:40", "12:00", "x"]),
  };
  for (const id of EXERCICES_REFERENCE) {
    t[`kg-${id}`] = de.parmi(["", "", "70", "62,5", "18.5", "0", "450", "a"]);
    t[`reps-${id}`] = t[`kg-${id}`] && de.chance(0.9) ? de.parmi(["8", "1", "12", "7,6", "31", ""]) : "";
  }
  return t;
}

describe("le formulaire des références", () => {
  it("lecture, première erreur et aperçu : comme l'ancienne appli", () => {
    const vus = { erreurs: 0, apercus: 0 };
    for (let g = 1; g <= 400; g += 1) {
      const de = new De(g);
      const textes = inventerTextes(de);
      const niveau = de.parmi(NIVEAUX);
      const avant = ancien.calculer({}, MOMENT, `(() => { const form = Object.fromEntries(Object.entries(args.textes).map(([c, value]) => ['ref-' + c, { value }]));
        const lues = lireReferences(form); return [lues.valeurs, lues.erreur, htmlApercuReferences(lues.valeurs, args.niveau)]; })()`, { textes, niveau }) as [unknown, string | null, string];
      const lu = lireReferences(textes);
      expect(JSON.parse(JSON.stringify([lu.valeurs, lu.erreur])), `saisie ${g}`).toEqual(JSON.parse(JSON.stringify([avant[0], avant[1]])));
      const gras = [...avant[2].matchAll(/<b>(.*?)<\/b>/g)].map((m) => m[1]);
      expect(apercuReferences(lu.valeurs, niveau).map((l) => l.valeur)).toEqual(gras);
      vus.erreurs += lu.erreur ? 1 : 0;
      vus.apercus += gras.length ? 1 : 0;
    }
    expect(vus.erreurs).toBeGreaterThan(50);
    expect(vus.apercus).toBeGreaterThan(50);
  });

  it("préférences en une phrase : comme l'ancienne appli", () => {
    for (let g = 1; g <= 100; g += 1) {
      const { profil } = inventerSportif(g).donnees;
      expect(textePreferences(profil)).toBe(ancien.calculer({}, MOMENT, "textePreferences(args)", profil.preferencesSport ?? {}));
    }
  });
});

describe("ce qui est enregistré", () => {
  const auj = "2026-12-30";
  const ligne = (x: Partial<LigneReference>): LigneReference => ({ cle: "squat-barre", saisie: null, saisie_le: null, seance: null, seance_le: null, ...x });
  const vide = textesReferences(inventerDepart([]));
  function inventerDepart(references: LigneReference[]): DonneesSport {
    const { profil } = inventerSportif(5).donnees;
    return donneesSport({ ...profil, sportReglages: { seances: 4, lieux: ["salle"], niveauMuscu: "pratique", niveauCourse: "pratique" } }, { ...SPORT_VIDE, references });
  }

  it("ouvrir puis enregistrer sans rien toucher : rien à envoyer", () => {
    for (let g = 1; g <= 200; g += 1) {
      const t = textesReferences(inventerSportif(g).donnees);
      expect(demandesReferences(t, t, [], auj)).toEqual([]);
    }
  });
  it("seulement les champs touchés, dans une forme que la base accepte", () => {
    const demandes = demandesReferences(vide, { ...vide, "kg-squat-barre": "80", "reps-squat-barre": "8", temps5: "25:00" }, [], auj);
    expect(demandes).toEqual([
      { table: "references_sport", action: "poser", cle: "course", valeur: { saisie: { temps5: 1500, date5: auj, date: auj } } },
      { table: "references_sport", action: "poser", cle: "squat-barre", valeur: { saisie: { kg: 80, reps: 8, rir: 0, date: auj, source: "profil" } } },
    ]);
    preparer(demandes, new Date()).forEach((m) => expect(formeModification.safeParse(m).success).toBe(true));
  });
  it("un champ vidé oublie aussi ce qui a été appris en séance", () => {
    const lignes = [ligne({ saisie: { kg: 60, reps: 8, date: "2026-12-01" }, seance: { kg: 70, reps: 8, date: "2026-12-20" } })];
    const t = textesReferences(inventerDepart(lignes));
    expect(t["kg-squat-barre"]).toBe("70");
    expect(demandesReferences(t, { ...t, "kg-squat-barre": "", "reps-squat-barre": "" }, lignes, auj).map((d) => "valeur" in d && d.valeur)).toEqual([{ saisie: null }, { seance: null }]);
  });
  it("course : un temps pas touché garde son jour, l'allure facile reste", () => {
    const lignes = [ligne({ cle: "course", saisie: { temps5: 1500, date5: "2026-11-01", date: "2026-11-01" } as never, seance: { facile: 350, date: "2026-12-20" } as never })];
    const t = textesReferences(inventerDepart(lignes));
    expect([t.temps5, t.facile]).toEqual(["25:00", "5:50"]);
    const [d] = demandesReferences(t, { ...t, temps10: "52:00" }, lignes, auj);
    expect("valeur" in d && d.valeur).toEqual({ saisie: { facile: 350, temps5: 1500, date5: "2026-11-01", temps10: 3120, date10: auj, date: auj } });
    expect(demandesReferences(t, { ...t, facile: "" }, lignes, auj).map((x) => "valeur" in x && x.valeur)).toEqual([{ saisie: { temps5: 1500, date5: "2026-11-01", date: auj } }, { seance: null }]);
  });
  it("un réglage ne change que son champ, et garde le jour de départ", () => {
    const { profil } = inventerSportif(5).donnees;
    const r = profil.sportReglages!;
    expect(avecReglages(profil, { seances: 2 }, auj)).toEqual({ ...profil, sportReglages: { ...r, seances: 2 } });
    const neuf = avecReglages({ ...profil, sportReglages: undefined, jours: ["lun", "mar", "jeu", "sam"] }, { niveauMuscu: "debutant" }, auj);
    expect(neuf.sportReglages).toEqual({ seances: 4, lieux: ["salle", "dehors"], exclus: [], niveauMuscu: "debutant", niveauCourse: "pratique", debut: auj });
    expect({ ...neuf, sportReglages: undefined, jours: profil.jours }).toEqual({ ...profil, sportReglages: undefined });
  });
});

describe("la semaine suit les réglages", () => {
  it("la date des références vient de la table : une séance test faite depuis n'est pas redemandée", () => {
    const l = { cle: "x", seance: null, seance_le: null };
    expect(dateReferences([], "2026-01-02")).toBe("2026-01-02");
    expect(dateReferences([{ ...l, saisie: { kg: 1, reps: 1, date: "2026-02-01" }, saisie_le: "2026-12-30T10:00:00Z" }], "2026-01-02")).toBe("2026-02-01");
    expect(dateReferences([{ ...l, saisie: null, saisie_le: "2026-03-05T12:00:00Z" }], "2026-01-02")).toBe("2026-03-05");
    expect(dateReferences([{ ...l, saisie: { kg: 1, reps: 1 }, saisie_le: "2026-12-30T10:00:00Z" }])).toBeUndefined();
  });

  it("chaque réglage changé : la même semaine qu'avec l'ancien appel à reorganiser", () => {
    let changees = 0;
    for (let g = 1; g <= 300; g += 1) {
      const { donnees, moment: { jour: auj } } = inventerSportif(g);
      const lundi = lundiDe(auj);
      const d: DonneesSport = { ...donnees, plansSport: majSemaines(donnees, auj, lundi) };
      const r = d.profil.sportReglages!;
      const avec = (x: Partial<typeof r>) => ({ ...d, profil: { ...d.profil, sportReglages: { ...r, ...x } } });
      const muscu = Object.fromEntries(["developpe-couche", "squat-barre", "rowing-haltere", "sdt-roumain", "chest-press", "presse"].map((id) => [id, { kg: 50, reps: 8, rir: 0, date: auj, source: "profil" }]));
      const cas: DonneesSport[] = [
        avec({ seances: r.seances === 3 ? 4 : 3 }), avec({ lieux: r.lieux?.includes("salle") ? ["maison"] : ["salle"] }),
        avec({ niveauMuscu: r.niveauMuscu === "debutant" ? "habitue" : "debutant" }), avec({ exclus: [...(r.exclus ?? []), "squat-barre", "developpe-couche"] }),
        { ...d, profil: { ...d.profil, preferencesSport: { course: "pasTrop", velo: "aime", poids: "aime", salle: "pasTrop" } } },
        { ...avec({ references: { course: { temps5: 1500, date5: auj }, muscu }, referencesDate: auj }), referencesSaisies: ["course:oui", "squat-barre:oui"] },
        { ...avec({ references: { course: {}, muscu: {} }, referencesDate: auj }), referencesSaisies: ["course:non", "squat-barre:non"] },
      ];
      cas.forEach((c, i) => {
        const obtenu = majSemaines(c, auj, lundi)[lundi];
        const attendu = planDeLaSemaine({ ...c, plansSport: reorganiser(c, auj, lundi) }, auj, lundi)?.plan;
        expect({ ...obtenu, empreinte: undefined }, `sportif ${g}, réglage ${i}`).toEqual({ ...attendu, empreinte: undefined });
        if (JSON.stringify(obtenu.jours) !== JSON.stringify(d.plansSport[lundi].jours)) changees += 1;
      });
    }
    expect(changees).toBeGreaterThan(300);
  });

  it("références remplies : la séance test ne demande plus que ce qui manque", () => {
    const { profil } = inventerSportif(5).donnees;
    const base = { ...profil, preferencesSport: {}, sportReglages: { seances: 4, lieux: ["salle" as const], niveauMuscu: "pratique" as const, niveauCourse: "pratique" as const } };
    const ligne = (cle: string, saisie: object): LigneReference => ({ cle, saisie, saisie_le: "2026-12-30T10:00:00Z", seance: null, seance_le: null });
    const besoin = (references: LigneReference[]) => besoinTest(donneesSport(base, { ...SPORT_VIDE, references }), 0);
    expect(besoin([])).toMatchObject({ footing: true, exercices: ["developpe-couche", "squat-barre", "rowing-haltere", "sdt-roumain"] });
    expect(besoin([ligne("course", { temps5: 1500 }), ligne("squat-barre", { kg: 80, reps: 8 })])).toMatchObject({ footing: false, exercices: ["developpe-couche", "rowing-haltere", "sdt-roumain"] });
  });
});
