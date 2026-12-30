import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { preparer } from "@/lib/donnees/envoyer";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { formeModification } from "@/lib/formes/modifications";
import { appliquer, type DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import { adaptation } from "@/lib/sport/adaptation";
import { majSemaines } from "@/lib/sport/demandes";
import { annulerSeance, type Carnet, changerCharges, changerRessenti, leverDouleur, noterSeance } from "@/lib/sport/noter";
import { donneesSport, type LigneReference, SPORT_VIDE } from "@/lib/sport/ranger-sport";
import { referenceSport } from "@/lib/sport/references";
import { exercicesACharger, lireAutre, lireCharges, lireCourse, lireFaite, lireTest, champsTest } from "@/lib/sport/saisies";
import { detailsReel, texteReel } from "@/lib/sport/texte-reel";
import type { DonneesSport, Profil, Seance, SeancePrevue } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

const NOMBRE = NOMBRE_SPORTIFS;
const COMPTE = "11111111-1111-4111-8111-111111111111";

/** Un compte sur un téléphone : ce qu'on note y passe comme dans l'appli */
class Telephone {
  donnees: DonneesProfil;
  minute = 0;
  constructor(d: DonneesSport, readonly auj: string) {
    const { references, ...reglages } = d.profil.sportReglages!;
    const le = `${ajouterJours(auj, -1)}T06:00:00.000Z`;
    const lignes: LigneReference[] = Object.entries(references?.muscu ?? {}).map(([cle, saisie]) => ({ cle, saisie, saisie_le: le, seance: null, seance_le: null }));
    if (Object.keys(references?.course ?? {}).length) lignes.push({ cle: "course", saisie: { ...references!.course, date: ajouterJours(auj, -1) }, saisie_le: le, seance: null, seance_le: null });
    this.donnees = {
      compte: COMPTE, lueLe: le, profil: { ...d.profil, sportReglages: reglages } as Profil,
      sport: { ...SPORT_VIDE, seances: d.seances, tournois: d.tournois, plansSport: d.plansSport, references: lignes },
    } as DonneesProfil;
  }
  get d() { return donneesSport(this.donnees.profil!, this.donnees.sport); }
  get carnet(): Carnet { return { d: this.d, lignes: this.donnees.sport.references, aujourdhui: this.auj }; }
  heure() { this.minute += 1; return new Date(Date.parse(`${this.auj}T10:00:00.000Z`) + this.minute * 60_000); }
  faire(demandes: DemandeHorsLigne[]) {
    const modifs = preparer(demandes, this.heure());
    modifs.forEach((m) => expect(formeModification.safeParse(JSON.parse(JSON.stringify(m))).error?.issues ?? []).toEqual([]));
    this.donnees = appliquer(this.donnees, modifs.map((modification, i) => ({ id: modification.id, ordre: i, compte: COMPTE, etat: "attente", modification }) as never));
  }
  noter(donnees: Omit<Seance, "id" | "noteeLe">, id: string) {
    const r = noterSeance(this.carnet, donnees, id, this.heure());
    this.faire(r.demandes);
    return r;
  }
  annuler(id: string) { this.faire(annulerSeance(this.carnet, this.d.seances.find((s) => s.id === id)!)); }
  /** Ce que l'appli conseille : charges, allures, références */
  conseils() {
    const d = this.d;
    return JSON.parse(JSON.stringify([d.profil.sportReglages?.references, referenceSport(d), adaptation(d)]));
  }
}
type Donnees = Omit<Seance, "id" | "noteeLe">;
const muscu = (date: string, kg: number, id = "squat-barre"): Donnees => ({ date, statut: "fait", type: "muscu", series: { [id]: [{ kg, reps: 8, fait: true }] } });
const footing = (date: string, allure: number): Donnees => ({ date, statut: "autre", type: "footing", duree: 40, distance: 7, allure });
const squat = (t: Telephone) => t.d.profil.sportReglages?.references?.muscu?.["squat-barre"]?.kg;
const facile = (t: Telephone) => t.d.profil.sportReglages?.references?.course?.facile;
/** Un sportif sans passé, avec ces références */
function neuf(course: Record<string, unknown> = {}, muscuRefs = {}) {
  const { donnees, moment } = inventerSportif(5);
  const profil = { ...donnees.profil, sportReglages: { ...donnees.profil.sportReglages!, references: { course, muscu: muscuRefs } } } as Profil;
  return new Telephone({ ...donnees, profil, seances: [], plansSport: {}, tournois: [] }, moment.jour);
}

describe("annuler une séance rend l'ancienne charge et l'ancienne allure", () => {
  it("une charge tapée par erreur ne compte plus", () => {
    const t = neuf({}, { "squat-barre": { kg: 60, reps: 8, date: "2025-01-01" } });
    t.noter(muscu(t.auj, 70), "a");
    t.noter(muscu(t.auj, 370), "b");
    expect(squat(t)).toBe(370);
    t.annuler("b");
    expect(squat(t)).toBe(70); // celle de la séance d'avant
    t.annuler("a");
    expect(squat(t)).toBe(60); // plus aucune séance : celle des réglages
  });

  it("l'allure facile revient, même si une autre course a été notée ensuite", () => {
    const t = neuf({ facile: 360 });
    t.noter(footing(t.auj, 330), "a");
    expect(facile(t)).toBe(351);
    t.annuler("a");
    expect(facile(t)).toBe(360);
    t.noter(footing(t.auj, 330), "fausse");
    t.noter(footing(t.auj, 350), "vraie");
    t.annuler("fausse");
    const seule = neuf({ facile: 360 });
    seule.noter(footing(seule.auj, 350), "vraie");
    expect(facile(t)).toBe(facile(seule));
  });

  it("sans allure connue : la première course annulée ne laisse rien", () => {
    const t = neuf();
    t.noter(footing(t.auj, 340), "a");
    expect(facile(t)).toBe(340);
    t.annuler("a");
    expect(facile(t)).toBeUndefined();
  });

  it("une valeur saisie après une séance reste, quand cette séance est annulée", () => {
    const t = neuf({}, {});
    t.noter(muscu(t.auj, 70), "a");
    t.faire([{ table: "references_sport", action: "poser", cle: "squat-barre", valeur: { saisie: { kg: 65, reps: 8, date: t.auj } } }]);
    expect(squat(t)).toBe(65);
    t.annuler("a");
    expect(squat(t)).toBe(65);
  });

  it("une valeur vidée dans les réglages ne revient pas", () => {
    const t = neuf();
    t.noter(muscu(t.auj, 70), "vieille");
    t.faire([{ table: "references_sport", action: "poser", cle: "squat-barre", valeur: { saisie: null } }, { table: "references_sport", action: "poser", cle: "squat-barre", valeur: { seance: null } }]);
    t.noter(muscu(t.auj, 80), "b");
    t.annuler("b");
    expect(squat(t)).toBeUndefined();
  });

  it(`sur ${NOMBRE} sportifs inventés : exactement les mêmes conseils que si elle n'avait jamais été notée`, () => {
    let touches = 0;
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment: { jour: auj } } = inventerSportif(g);
      if (!d.profil.sportReglages) continue;
      const [avec, sans] = [new Telephone(d, auj), new Telephone(d, auj)];
      const suite = [muscu(auj, 40 + (g % 60)), footing(auj, 300 + (g % 90)), muscu(auj, 50 + (g % 50), "developpe-couche"), footing(auj, 320 + (g % 60)), muscu(auj, 45 + (g % 70))];
      const fausse = g % suite.length;
      suite.forEach((s, i) => {
        avec.noter(s, `n${i}`);
        if (i !== fausse) sans.noter(s, `n${i}`);
        else sans.heure();
        if (i !== fausse) sans.minute = avec.minute;
      });
      if (JSON.stringify(avec.conseils()) !== JSON.stringify(sans.conseils())) touches += 1;
      avec.annuler(`n${fausse}`);
      expect(avec.conseils(), `sportif ${g}`).toEqual(sans.conseils());
    }
    expect(touches).toBeGreaterThan(NOMBRE / 4);
  });
});

describe("noter une séance", () => {
  const ancien = new AncienMoteur();
  it("mêmes références que l'ancienne appli", () => {
    ancien.calculer({}, { jour: "2026-12-28", heure: 9 }, "(conseilDouleur = () => {}, motApresSeance = () => {}, 0)");
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      if (!d.profil.sportReglages) continue;
      const t = new Telephone(d, moment.jour);
      const s = g % 2 ? muscu(moment.jour, 40 + (g % 60)) : footing(moment.jour, 300 + (g % 120));
      const avant = t.d;
      t.noter(s, "nouvelle");
      const { course, muscu: m } = ancien.calculer(avant, moment, "(() => { enregistrerSeance(args); return etat.profil.sportReglages.references; })()", { ...s, id: "nouvelle" }) as { course: { facile?: number }; muscu: Record<string, unknown> };
      expect(facile(t), `allure ${g}`).toBe(course?.facile);
      expect(JSON.parse(JSON.stringify(t.d.profil.sportReglages!.references!.muscu)), `charges ${g}`).toEqual(JSON.parse(JSON.stringify(m)));
    }
  });

  it("le même message que l'ancienne appli : ce qui change dans la semaine", () => {
    let changees = 0;
    for (let g = 1; g <= NOMBRE; g += 7) { // plus lent : chaque cas prépare quatre semaines
      const { donnees: d, moment } = inventerSportif(g);
      const prevu = d.plansSport[lundiDe(moment.jour)]?.jours[moment.jour];
      if (!d.profil.sportReglages || !prevu) continue;
      const t = new Telephone({ ...d, plansSport: majSemaines(d, moment.jour, ajouterJours(lundiDe(moment.jour), 7)) }, moment.jour);
      const avant = t.d;
      const s = { date: moment.jour, statut: g % 2 ? "pas-faite" : "autre", type: g % 2 ? prevu.type : "padel", ...(g % 2 ? {} : { duree: 90 }), planId: prevu.id } as const;
      const { changements } = t.noter(s, "nouvelle");
      if (changements.length) changees += 1;
      memeResultat(`changements ${g}`, ancien.calculer(avant, moment, "(() => { adaptation(); const avant = photoPlan(); etat.seances.push(args); majReferencesDepuis(args); reorganiser(lundiDe(args.date)); return changementsPlan(avant); })()", { ...s, id: "nouvelle" }), changements);
    }
    expect(changees).toBeGreaterThan(5);
  });

  it("ressenti touché deux fois : effacé. Douleur passée : datée, le reste ne change pas", () => {
    const t = neuf();
    const { seance } = t.noter({ ...muscu(t.auj, 60), douleur: { zone: "genou" } }, "a");
    t.faire(changerRessenti(seance, "facile"));
    expect(t.d.seances[0].ressenti).toBe("facile");
    t.faire(changerRessenti(t.d.seances[0], "facile"));
    t.faire(leverDouleur(t.d.seances[0], t.auj));
    expect(t.d.seances).toEqual([{ ...seance, ressenti: null, douleur: { zone: "genou", levee: t.auj } }]);
  });

  it("charges corrigées puis effacées après coup : les conseils suivent", () => {
    const t = neuf({}, { "squat-barre": { kg: 60, reps: 8, date: "2025-01-01" } });
    t.noter({ date: t.auj, statut: "fait", type: "muscu" }, "a");
    const corriger = (charges: NonNullable<Seance["charges"]>) => t.faire(changerCharges(t.carnet, t.d.seances[0], charges, t.heure()));
    corriger({ "squat-barre": { kg: 380, reps: 8 } });
    expect(squat(t)).toBe(380);
    corriger({ "squat-barre": { kg: 80, reps: 8 } });
    expect(squat(t)).toBe(80);
    corriger({});
    expect([squat(t), t.d.seances[0].charges]).toEqual([60, undefined]);
  });
});

describe("les formulaires", () => {
  const jour = "2026-12-28";
  const course: SeancePrevue = { id: "plan-x", type: "cardio", intensite: "leger", titre: "Footing", sorte: "footing", duree: 40 };
  it("course : allure calculée, tapée, ou en km/h", () => {
    const base = { date: jour, statut: "fait", type: "footing", sorte: "footing", planId: "plan-x" };
    expect(lireCourse({ duree: "45", distance: "8,2" }, jour, course).donnees).toEqual({ ...base, duree: 45, distance: 8.2, allure: 329 });
    expect(lireCourse({ duree: "45", allure: "5:30", mesure: "allure" }, jour, course).donnees).toEqual({ ...base, duree: 45, allure: 330 });
    expect(lireCourse({ duree: "45", allure: "12", mesure: "vitesse", ressenti: "facile" }, jour, course).donnees).toEqual({ ...base, duree: 45, allure: 300, ressenti: "facile" });
    expect(lireCourse({ duree: "30", tenues: "non" }, jour, { ...course, sorte: "fractionne" }).donnees).toMatchObject({ type: "fractionne", repsTenues: false });
    expect([{ duree: "" }, { duree: "700" }, { duree: "45", distance: "abc" }, { duree: "45", allure: "530" }, { duree: "45", mal: "on" }].map((t) => lireCourse(t, jour, course).erreur))
      .toEqual(["Indique la durée en minutes.", "Indique la durée en minutes.", "La distance doit être en km, par exemple 6,5.", "Écris l’allure en minutes et secondes, par exemple 5:30.", "Indique où tu as eu mal."]);
  });
  it("autre chose : un champ caché n'est pas noté", () => {
    expect(lireAutre({ type: "padel", duree: "90", distance: "5", allure: "x", zone: "haut" }, jour, "autre", course).donnees).toEqual({ date: jour, statut: "autre", type: "padel", duree: 90, planId: "plan-x" });
    expect(lireAutre({ type: "muscu", duree: "50", zone: "haut", mal: "on", zoneMal: "genou" }, jour, "ajoutee", course).donnees).toEqual({ date: jour, statut: "ajoutee", type: "muscu", duree: 50, zone: "haut", douleur: { zone: "genou" } });
    expect(lireAutre({ type: "footing", duree: "50", distance: "10" }, jour, "ajoutee", undefined).donnees).toMatchObject({ distance: 10, allure: 300 });
  });
  it("faite comme prévu, sans rien d'autre", () => {
    expect(JSON.parse(JSON.stringify(lireFaite({}, jour, course).donnees))).toEqual({ date: jour, statut: "fait", type: "cardio", sorte: "footing", duree: 40, planId: "plan-x" });
  });
  it("test : les résultats vont au bon endroit", () => {
    const { donnees: d } = inventerSportif(5);
    d.profil.sportReglages = { ...d.profil.sportReglages!, lieux: ["salle"], exclus: [] };
    const test: SeancePrevue = { id: "plan-t", type: "test", intensite: "test", titre: "Test", footing: true, variante: "complet", exercices: [{ id: "squat-barre" }, { id: "planche" }] };
    const champs = champsTest(d, test);
    expect(champs.map((c) => [c.champ, c.unite])).toEqual([["kg-squat-barre", "kg"], ["reps-planche", "s"]]);
    expect(lireTest({ distance: "3,8", "kg-squat-barre": "60", "reps-planche": "75" }, jour, test, champs).donnees?.resultats).toEqual({ charges: { "squat-barre": 60 }, reps: { planche: 75 }, distance: 3.8 });
    expect(lireTest({ "kg-squat-barre": "20" }, jour, { ...test, variante: "apprentissage" }, champs).donnees?.resultats).toEqual({ charges: {}, reps: {}, chargesApprentissage: { "squat-barre": 20 } });
    expect([lireTest({ distance: "20" }, jour, test, champs).erreur, lireTest({ "kg-squat-barre": "900" }, jour, test, champs).erreur]).toEqual(["La distance en 20 minutes doit être entre 0,5 et 10 km.", "Vérifie les nombres saisis."]);
  });
  it("charges : vide n'est pas noté, faux est refusé, un circuit n'en a pas", () => {
    const t = neuf();
    t.donnees.profil!.sportReglages = { ...t.donnees.profil!.sportReglages!, lieux: ["salle"], exclus: [] };
    const s: Seance = { id: "a", date: t.auj, statut: "fait", type: "muscu", charges: { "squat-barre": { kg: 62.5, reps: 6 } } };
    const liste = exercicesACharger(t.d, s, undefined, adaptation(t.d));
    expect(liste.find((e) => e.id === "squat-barre")).toEqual({ id: "squat-barre", nom: "Squat barre", kg: "62,5", reps: "6" });
    expect(lireCharges({ "kg-squat-barre": "65", "reps-squat-barre": "8", "kg-sdt-roumain": " ", "reps-sdt-roumain": "8" }, liste).donnees).toEqual({ "squat-barre": { kg: 65, reps: 8 } });
    expect(lireCharges({ "kg-squat-barre": "650", "reps-squat-barre": "8" }, liste).erreur).toMatch(/Pour chaque exercice/);
    expect(exercicesACharger(t.d, s, { type: "muscu", mode: "poids", intensite: "intense", titre: "Circuit" }, adaptation(t.d))).toEqual([]);
  });
});

describe("ce qui a été fait, en une ligne", () => {
  const ancien = new AncienMoteur();
  it("les mêmes textes que l'ancienne appli", () => {
    let n = 0;
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      memeResultat(`textes ${g}`, ancien.calculer(d, moment, "etat.seances.map(texteReel)"), d.seances.map(texteReel));
      n += d.seances.length;
    }
    expect(n).toBeGreaterThan(NOMBRE);
    expect(detailsReel({ id: "a", date: "2026-12-28", statut: "fait", type: "muscu", series: { "squat-barre": [{ kg: 60, reps: 8, fait: true }, { fait: false }] }, charges: { "squat-barre": { kg: 60, reps: 8 } }, douleur: { zone: "genou" } }, undefined))
      .toEqual(["1 série cochée", "Squat barre : 60 kg × 8", "Douleur : genou"]);
  });
});
