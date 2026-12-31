import { beforeAll, describe, expect, it } from "vitest";
import { ajouterJours, joursDeLaSemaine, lundiDe } from "@/lib/calculs/dates";
import { preparer } from "@/lib/donnees/envoyer";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { formeModification, type Modification } from "@/lib/formes/modifications";
import { appliquer, type DemandeHorsLigne } from "@/lib/horsligne/appliquer";
import { demandesSemaines, demandeVersion, majSemaines } from "@/lib/sport/demandes";
import { demandesSansWhoop, demandesWhoop } from "@/lib/sport/importer-whoop";
import { annulerSeance, changerRessenti, mettreEnPlus, noterSeance } from "@/lib/sport/noter";
import { donneesSport, SPORT_VIDE } from "@/lib/sport/ranger-sport";
import type { LigneWhoop, Profil, Seance } from "@/lib/types";

const COMPTE = "11111111-1111-4111-8111-111111111111";
const LUNDI = "2026-12-28";
const AUJ = "2026-12-31";
const CONNECTE = "2026-12-28T05:00:00.000Z";
const profil = {
  sexe: "homme", age: 30, taille: 180, poids: 85, objectif: "perte", poidsVise: 78, rythme: "normal", travail: "assis", sport: "0", jours: ["lun"],
  sportReglages: { seances: 4, lieux: ["salle", "dehors"], niveauMuscu: "pratique", niveauCourse: "pratique", debut: LUNDI, referencesDate: LUNDI },
} as unknown as Profil;

const seance = (id: string, jour: string, sport: string, plus: object = {}, fin = `${jour}T18:00:00.000Z`): LigneWhoop =>
  ({ type: "seance", whoop_id: id, jour, donnees: { sport, minutes: 45, kcal: 400, fcMoy: 140, fcMax: 170, effort: 11, fin, ...plus } }) as LigneWhoop;

/** Le compte dans la base : comme la fonction SQL, la plus récente gagne, et une séance supprimée ne revient pas */
class Compte {
  donnees: DonneesProfil;
  versions = new Map<string, number>();
  suppressions = new Map<string, number>();
  constructor(whoop: LigneWhoop[], plus: Partial<DonneesProfil> = {}) {
    this.donnees = {
      compte: COMPTE, lueLe: CONNECTE, profil, sport: SPORT_VIDE, whoop, depart: null,
      whoopEtat: { connecteLe: CONNECTE, derniereSynchro: CONNECTE, aRenouveler: false, annulees: [] }, ...plus,
    } as DonneesProfil;
  }
  /** Ce que lireProfil renverrait */
  lire(): DonneesProfil & { profil: Profil } {
    const { sport, whoopEtat } = this.donnees;
    const seancesLe = Object.fromEntries(sport.seances.map((s) => [s.id, new Date(this.versions.get(`seances_sport|${s.id}`) ?? 0).toISOString()]));
    const annulees = [...this.suppressions].filter(([cle, quand]) => cle.startsWith("seances_sport|whoop-") && whoopEtat && quand > Date.parse(whoopEtat.connecteLe)).map(([cle]) => cle.slice("seances_sport|whoop-".length));
    return structuredClone({ ...this.donnees, sport: { ...sport, seancesLe }, whoopEtat: whoopEtat && { ...whoopEtat, annulees } }) as DonneesProfil & { profil: Profil };
  }
  recevoir(demandes: DemandeHorsLigne[], heure = `${AUJ}T20:00:00.000Z`): string[] {
    return preparer(demandes, new Date(heure)).map((m) => {
      expect(formeModification.safeParse(JSON.parse(JSON.stringify(m))).error?.issues ?? []).toEqual([]);
      const cle = `${m.table}|${m.cle}`;
      const quand = Date.parse(m.quand);
      if (m.action !== "supprimer" && (this.suppressions.get(cle) ?? -1) >= quand) return "ignoree";
      const existe = m.table !== "seances_sport" || this.donnees.sport.seances.some((s) => s.id === m.cle);
      if ((m.action === "corriger" && !existe) || (this.versions.get(cle) ?? -1) >= quand) return "ignoree";
      if (m.action === "supprimer") this.suppressions.set(cle, quand);
      this.versions.set(cle, quand);
      this.donnees = appliquer(this.donnees, [{ numero: 1, compte: COMPTE, etat: "attente", modification: m as Modification } as never]);
      return "faite";
    });
  }
  importer(auj = AUJ) {
    const d = this.lire();
    return this.recevoir(demandesWhoop(d, auj));
  }
  semaine(auj = AUJ) {
    const { profil: p, sport } = this.lire();
    this.recevoir(demandesSemaines(sport.plansSport, majSemaines(donneesSport(p, sport), auj, lundiDe(auj)), sport.semainesLe, auj));
  }
  seances = () => this.donnees.sport.seances;
  prevu = (j: string) => this.donnees.sport.plansSport[lundiDe(j)].jours[j];
}
const deja = (c: Compte) => demandesWhoop(c.lire(), AUJ);

describe("les séances Whoop dans le compte", () => {
  let jourMuscu = "";
  beforeAll(() => {
    const c = new Compte([]);
    c.semaine(LUNDI);
    jourMuscu = joursDeLaSemaine(LUNDI).find((j) => c.prevu(j).type === "muscu" && j <= AUJ)!;
    expect(jourMuscu).toBeTruthy();
  });

  it("une muscu reconnue remplit la séance prévue, une seule fois", () => {
    const c = new Compte([seance("m1", jourMuscu, "weightlifting")]);
    c.semaine(LUNDI);
    c.importer();
    expect(c.seances()).toMatchObject([{ id: "whoop-m1", statut: "fait", type: "muscu", source: "whoop", planId: `plan-${jourMuscu}`, noteeLe: `${jourMuscu}T18:00:00.000Z` }]);
    expect(deja(c)).toEqual([]);
  });

  it("deux appareils importent en même temps : une seule séance", () => {
    const c = new Compte([seance("m1", jourMuscu, "weightlifting")]);
    c.semaine(LUNDI);
    const [a, b] = [demandesWhoop(c.lire(), AUJ), demandesWhoop(c.lire(), AUJ)];
    c.recevoir(a);
    c.recevoir(b);
    expect(c.seances()).toHaveLength(1);
    expect(deja(c)).toEqual([]);
  });

  it("annulée, elle ne revient jamais, même par un appareil en retard", () => {
    const c = new Compte([seance("m1", jourMuscu, "weightlifting")]);
    c.semaine(LUNDI);
    const enRetard = demandesWhoop(c.lire(), AUJ);
    c.importer();
    const { profil: p, sport } = c.lire();
    c.recevoir(annulerSeance({ d: donneesSport(p, sport), lignes: sport.references, aujourdhui: AUJ }, sport.seances[0]));
    expect(c.seances()).toEqual([]);
    c.recevoir(enRetard);
    expect(c.seances()).toEqual([]);
    expect(deja(c)).toEqual([]);
  });

  it("une séance de l'ancienne appli, avec un autre identifiant : pas de double, et l'annuler suffit", () => {
    const ancienne: Seance = { id: "abc", date: jourMuscu, statut: "ajoutee", enPlus: true, type: "muscu", duree: 45, source: "whoop", whoop: { id: "m1", sport: "weightlifting" } };
    const c = new Compte([seance("m1", jourMuscu, "weightlifting")], { sport: { ...SPORT_VIDE, seances: [ancienne] } });
    c.semaine(LUNDI);
    c.importer();
    expect(c.seances().map((s) => s.id)).toEqual(["abc"]);
    const { profil: p, sport } = c.lire();
    c.recevoir(annulerSeance({ d: donneesSport(p, sport), lignes: [], aujourdhui: AUJ }, sport.seances[0]));
    expect(c.seances()).toEqual([]);
    expect(deja(c)).toEqual([]);
  });

  it("un ressenti noté ailleurs au même moment n'est pas perdu", () => {
    const c = new Compte([seance("m1", jourMuscu, "weightlifting")]);
    c.semaine(LUNDI);
    c.importer();
    // Whoop recalcule ses chiffres
    c.donnees = { ...c.donnees, whoop: [seance("m1", jourMuscu, "weightlifting", { kcal: 455 })] };
    c.semaine();
    const chiffres = demandesWhoop(c.lire(), AUJ);
    expect(chiffres).toMatchObject([{ action: "corriger", cle: "whoop-m1" }]);
    c.recevoir(changerRessenti(c.seances()[0], "difficile"));
    expect(c.recevoir(chiffres)).toEqual(["ignoree"]);
    c.importer();
    expect(c.seances()[0]).toMatchObject({ ressenti: "difficile", whoop: { kcal: 455 } });
    expect(deja(c)).toEqual([]);
  });

  it("notée à la main : complétée, pas doublée", () => {
    const c = new Compte([]);
    c.semaine(LUNDI);
    const { profil: p, sport } = c.lire();
    c.recevoir(noterSeance({ d: donneesSport(p, sport), lignes: [], aujourdhui: AUJ }, { date: jourMuscu, statut: "fait", type: "muscu", duree: 60, planId: `plan-${jourMuscu}` }, "main", new Date(`${AUJ}T09:00:00Z`)).demandes);
    c.donnees = { ...c.donnees, whoop: [seance("m1", jourMuscu, "weightlifting")] };
    c.importer();
    expect(c.seances()).toMatchObject([{ id: "main", statut: "fait", duree: 60, whoop: { id: "m1", kcal: 400 } }]);
    expect(c.seances()[0].source).toBeUndefined();
    expect(deja(c)).toEqual([]);
  });

  it("une marche reste une activité ; une séance ouverte dans l'appli attend", () => {
    const enCours = { id: "ec", le: `${AUJ}T09:00:00.000Z`, donnees: { date: AUJ, titre: "Muscu", circuit: false, exercices: [] } };
    const c = new Compte([seance("p1", jourMuscu, "walking"), seance("m2", AUJ, "weightlifting", {}, `${AUJ}T10:00:00.000Z`)], { sport: { ...SPORT_VIDE, enCours } });
    c.semaine(LUNDI);
    c.importer();
    expect(c.seances()).toMatchObject([{ id: "whoop-p1", statut: "ajoutee", type: "marche" }]);
    c.donnees = { ...c.donnees, sport: { ...c.donnees.sport, enCours: null } };
    c.importer();
    expect(c.seances().map((s) => s.id).sort()).toEqual(["whoop-m2", "whoop-p1"]);
  });

  it("autre chose que prévu, puis « Ce n'était pas ma séance prévue » : la séance prévue reste à faire", () => {
    const c = new Compte([seance("t1", jourMuscu, "padel")]);
    c.semaine(LUNDI);
    c.importer();
    expect(c.seances()[0]).toMatchObject({ statut: "autre", planId: `plan-${jourMuscu}` });
    c.recevoir(mettreEnPlus(c.seances()[0]));
    expect(c.seances()[0]).toMatchObject({ statut: "ajoutee", enPlus: true });
    expect(c.seances()[0].planId).toBeUndefined();
    expect(deja(c)).toEqual([]);
  });

  it("avant « Repartir de zéro », pas relié, ou trop courte : rien", () => {
    const vieille = seance("v1", ajouterJours(AUJ, -10), "running");
    expect(demandesWhoop(new Compte([vieille], { depart: { date: LUNDI, le: CONNECTE } }).lire(), AUJ)).toEqual([]);
    expect(demandesWhoop(new Compte([vieille], { whoopEtat: null }).lire(), AUJ)).toEqual([]);
    expect(demandesWhoop(new Compte([seance("c1", AUJ, "running", { minutes: 3 })]).lire(), AUJ)).toEqual([]);
  });

  it("déconnexion : ses séances partent, ses chiffres aussi, celles notées à la main restent", () => {
    const main: Seance = { id: "main", date: jourMuscu, statut: "fait", type: "muscu", duree: 60, whoop: { id: "m1", kcal: 400 } };
    const c = new Compte([seance("r1", AUJ, "running", { distance: 8000 })], { sport: { ...SPORT_VIDE, seances: [main] } });
    c.semaine(LUNDI);
    c.importer();
    expect(c.seances()).toHaveLength(2);
    const { profil: p, sport } = c.lire();
    c.recevoir(demandesSansWhoop({ profil: p, sport }), `${AUJ}T21:00:00.000Z`);
    expect(c.seances()).toEqual([{ id: "main", date: jourMuscu, statut: "fait", type: "muscu", duree: 60 }]);
    expect(c.donnees.sport.references.every((r) => !r.seance)).toBe(true);
    // Reliée à nouveau plus tard : elle revient
    c.donnees = { ...c.donnees, whoopEtat: { ...c.donnees.whoopEtat!, connecteLe: `${AUJ}T22:00:00.000Z` } };
    c.importer();
    expect(c.seances().map((s) => s.id)).toContain("whoop-r1");
  });

  it("version légère : choisie, gardée quand la semaine se refait, puis annulée", () => {
    const c = new Compte([]);
    c.semaine(jourMuscu);
    const normale = c.prevu(jourMuscu);
    const choisir = (choix: "legere" | "normale", h: string) => {
      const { profil: p, sport } = c.lire();
      c.recevoir(demandeVersion(donneesSport(p, sport), jourMuscu, choix, sport.semainesLe, new Date(`${jourMuscu}T${h}:00Z`)));
    };
    choisir("legere", "08:00");
    expect(c.prevu(jourMuscu)).toMatchObject({ legere: true, id: normale.id });
    c.donnees = { ...c.donnees, sport: { ...c.donnees.sport, tournois: [ajouterJours(LUNDI, 6)] } };
    c.semaine(jourMuscu);
    expect(c.prevu(jourMuscu).legere).toBe(true);
    choisir("normale", "09:00");
    expect(c.prevu(jourMuscu).legere).toBeUndefined();
    c.semaine(jourMuscu);
    expect(c.prevu(jourMuscu).legere).toBeUndefined();
  });
});
