import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { rangerJournal, type LigneCompte } from "@/lib/calculs/journal";
import { lireCleCourse, rangerMenus } from "@/lib/calculs/ranger-menus";
import type { DonneesProfil } from "@/lib/donnees/lire-profil";
import { formeEnvoi, type Modification } from "@/lib/formes/modifications";
import { demandeCourse, demandesAuto } from "@/lib/menus/demandes";
import { demandesSemaines, demandeTournoi, majSemaines } from "@/lib/sport/demandes";
import { annulerSeance, noterSeance } from "@/lib/sport/noter";
import { adaptation } from "@/lib/sport/adaptation";
import { changerSerie, commencer, demandeBrouillon, demandeFermer, finir } from "@/lib/sport/seance-en-cours";
import { demandesReferences, textesReferences } from "@/lib/sport/reglages";
import { donneesSport, type LigneReference, rangerSeances, SPORT_VIDE } from "@/lib/sport/ranger-sport";
import type { Flamme, JourMenu, PlanSemaine, Profil, Seance, SeanceEnCours, SeancePrevue } from "@/lib/types";

// La file d'attente et la copie, avec un faux téléphone et un faux compte qui suit les règles de la base :
// la modification la plus récente gagne, une ligne supprimée le reste, une heure en avance est ramenée à celle du serveur.

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const profil: Profil = { sexe: "homme", age: 30, taille: 180, poids: 85, objectif: "maintien", rythme: "normal", travail: "assis", sport: "0" };
const flamme: Flamme = { serie: 3, record: 5, jokers: 0, dernier: "2026-12-25", message: null };

class FauxServeur {
  connecte: string | null = A;
  mode: "normal" | "coupe" | "reponse-perdue" = "normal";
  envois: Modification[][] = [];
  heure = Date.parse("2026-12-28T10:00:00.000Z");
  lignes: Record<string, Map<string, { quand: number; kg: number | null }>> = { [A]: new Map(), [B]: new Map() };
  repas: Record<string, Map<string, { quand: number; valeur: Omit<LigneCompte, "id"> | null }>> = { [A]: new Map(), [B]: new Map() };
  blocs: Record<string, { profil: Profil; flamme: Flamme }> = { [A]: { profil, flamme }, [B]: { profil, flamme } };
  refuserKg: number | null = null;
  jours: Record<string, Map<string, { quand: number; v: JourMenu }>> = { [A]: new Map(), [B]: new Map() };
  semaines: Record<string, Map<string, { quand: number; v: PlanSemaine }>> = { [A]: new Map(), [B]: new Map() };
  references: Record<string, Map<string, LigneReference>> = { [A]: new Map(), [B]: new Map() };
  seances: Record<string, Map<string, { quand: number; v: Seance | null }>> = { [A]: new Map(), [B]: new Map() };
  enCours: Record<string, { quand: number; id: string; v: SeanceEnCours["donnees"] } | null> = { [A]: null, [B]: null };
  fermees = new Set<string>();
  tournois: Record<string, string[]> = { [A]: [], [B]: [] };
  courses: Record<string, Map<string, { quand: number; g: number }>> = { [A]: new Map(), [B]: new Map() };

  repondre = async (_: string, options: { body: string }): Promise<Response> => {
    if (this.mode === "coupe") throw new TypeError("Failed to fetch");
    const envoi = formeEnvoi.safeParse(JSON.parse(options.body));
    if (!this.connecte) return new Response("{}", { status: 401 });
    if (!envoi.success) return new Response("{}", { status: 400 });
    if (envoi.data.compte !== this.connecte) return new Response("{}", { status: 409 });
    this.envois.push(envoi.data.modifications);
    this.heure += 1000;
    const resultats = envoi.data.modifications.map((m) => ({ id: m.id, etat: this.appliquer(this.connecte as string, m) }));
    if (this.mode === "reponse-perdue") throw new TypeError("Load failed");
    return Response.json({ resultats, le: new Date(this.heure).toISOString() });
  };
  private appliquer(compte: string, m: Modification) {
    const quand = Math.min(Date.parse(m.quand), this.heure);
    if (m.table === "profils" && m.cle === "tournois") {
      this.tournois[compte] = m.valeur;
      return "faite";
    }
    if (m.table === "profils") {
      Object.assign(this.blocs[compte], { [m.cle]: m.valeur });
      return "faite";
    }
    if (m.table === "courses") {
      const avant = this.courses[compte].get(m.cle);
      if (avant && avant.quand >= quand) return "ignoree";
      this.courses[compte].set(m.cle, { quand, g: m.valeur.grammes });
      return "faite";
    }
    if (m.table === "references_sport") {
      const vide = { cle: m.cle, saisie: null, saisie_le: null, seance: null, seance_le: null };
      const avant = this.references[compte].get(m.cle) ?? vide;
      const cote = "saisie" in m.valeur ? "saisie" : "seance";
      if (Date.parse(avant[`${cote}_le`] ?? "") >= quand) return "ignoree";
      this.references[compte].set(m.cle, { ...avant, ...m.valeur, [`${cote}_le`]: new Date(quand).toISOString() });
      return "faite";
    }
    if (m.table === "seance_en_cours") {
      const avant = this.enCours[compte];
      if (m.action === "supprimer") {
        this.fermees.add(m.cle);
        if (avant?.id !== m.cle) return "ignoree";
        this.enCours[compte] = null;
        return "faite";
      }
      if (this.fermees.has(m.cle) || this.seances[compte].has(m.cle) || (avant && avant.quand >= quand)) return "ignoree";
      this.enCours[compte] = { quand, id: m.cle, v: m.valeur };
      return "faite";
    }
    if (m.table === "seances_sport") {
      const avant = this.seances[compte].get(m.cle);
      if (m.action === "supprimer") {
        this.seances[compte].set(m.cle, { quand, v: null });
        return avant?.v ? "faite" : "ignoree";
      }
      if ((avant && avant.quand >= quand) || (m.action === "corriger" && !avant?.v)) return "ignoree";
      this.seances[compte].set(m.cle, { quand, v: m.valeur });
      return "faite";
    }
    if (m.table === "semaines_sport") {
      const avant = this.semaines[compte].get(m.cle);
      if (m.action === "creer" ? avant : !avant || avant.quand >= quand) return "ignoree";
      this.semaines[compte].set(m.cle, { quand, v: m.valeur });
      return "faite";
    }
    if (m.table === "menus_jours") {
      const avant = this.jours[compte].get(m.cle);
      if (m.action === "creer" ? avant : m.action === "ajuster" ? !avant || avant.quand >= quand : avant && avant.quand >= quand) return "ignoree";
      this.jours[compte].set(m.cle, { quand, v: m.valeur });
      return "faite";
    }
    if (m.table === "lignes_repas") {
      const avant = this.repas[compte].get(m.cle);
      if (m.action === "supprimer") {
        this.repas[compte].set(m.cle, { quand, valeur: null });
        return avant?.valeur ? "faite" : "ignoree"; // comme la base : rien à supprimer
      }
      if ((avant && avant.quand >= quand) || (m.action === "corriger" && !avant?.valeur)) return "ignoree";
      this.repas[compte].set(m.cle, { quand, valeur: m.valeur });
      return "faite";
    }
    if (m.table !== "pesees") throw new Error("inattendu");
    const kg = m.action === "supprimer" ? null : m.valeur.kg;
    if (kg !== null && kg === this.refuserKg) return "refusee";
    const avant = this.lignes[compte].get(m.cle);
    if (avant && avant.quand >= quand) return "ignoree";
    this.lignes[compte].set(m.cle, { quand, kg });
    return "faite";
  }
  private lireEnCours(compte: string): SeanceEnCours | null {
    const e = this.enCours[compte];
    return e && { id: e.id, le: new Date(e.quand).toISOString(), donnees: structuredClone(e.v) };
  }
  envoisPesees = () => this.envois.filter((e) => e[0].table === "pesees");
  pesees = (compte = A) => [...this.lignes[compte]].filter(([, l]) => l.kg !== null).map(([date, l]) => ({ date, kg: l.kg as number })).sort((a, b) => a.date.localeCompare(b.date));
  lire = async (): Promise<DonneesProfil> => {
    if (this.mode === "coupe" || !this.connecte) throw new TypeError("Failed to fetch");
    this.heure += 1000;
    return { compte: this.connecte, lueLe: new Date(this.heure).toISOString(), pesees: this.pesees(this.connecte), bilanVu: null, derniereProposition: null, garde: {}, whoop: [], whoopEtat: null, depart: null, perso: [], poidsUnites: {}, recents: [], plats: [], favoris: [],
      journal: rangerJournal([...this.repas[this.connecte]].flatMap(([id, l]) => (l.valeur ? [{ id, ...l.valeur }] : []))), journalDepuis: "2026-10-29",
      creatine: { suivie: true, jours: [] },
      menus: rangerMenus({ jours: [...this.jours[this.connecte]].map(([jour, j]) => ({ jour, donnees: j.v })), recettes: [], aliments: [], courses: [...this.courses[this.connecte]].map(([cle, c]) => ({ lundi: lireCleCourse(cle)[0], aliment_id: lireCleCourse(cle)[1], grammes: c.g })) }),
      menusLe: Object.fromEntries([...this.jours[this.connecte]].map(([jour, j]) => [jour, new Date(j.quand).toISOString()])),
      sport: { ...SPORT_VIDE, seances: rangerSeances([...this.seances[this.connecte].values()].flatMap((s) => (s.v ? [s.v] : []))), tournois: this.tournois[this.connecte], references: [...this.references[this.connecte].values()],
        enCours: this.lireEnCours(this.connecte),
        plansSport: Object.fromEntries([...this.semaines[this.connecte]].map(([lundi, s]) => [lundi, s.v])),
        semainesLe: Object.fromEntries([...this.semaines[this.connecte]].map(([lundi, s]) => [lundi, new Date(s.quand).toISOString()])) },
      ...structuredClone(this.blocs[this.connecte]) };
  };
}

let serveur: FauxServeur;

/** Ouvre l'appli sur un téléphone. Le même « disque » : l'appli a été fermée puis rouverte. */
async function ouvrir(disque = new IDBFactory()) {
  vi.resetModules();
  globalThis.indexedDB = disque;
  vi.doMock("@/app/actions/profil", () => ({ relireProfil: () => serveur.lire() }));
  const magasin = await import("@/lib/horsligne/magasin");
  const { vider } = await import("@/lib/horsligne/vider");
  const { appliquer, nombreAEnvoyer } = await import("@/lib/horsligne/appliquer");
  const { synchroniser } = await import("@/lib/horsligne/synchroniser");
  await magasin.relireTelephone();
  return {
    ...magasin, vider, synchroniser, disque,
    peser: (date: string, kg: number, compte = A) => magasin.ajouter(compte, [{ table: "pesees", action: "poser", cle: date, valeur: { kg } }]),
    supprimer: (date: string) => magasin.ajouter(A, [{ table: "pesees", action: "supprimer", cle: date }]),
    ecran: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && appliquer(copie, file).pesees;
    },
    noter: (id: string, mange: number | null, action: "poser" | "corriger" = "poser") => magasin.ajouter(A, [{
      table: "lignes_repas", action, cle: id,
      valeur: { jour: "2026-12-28", repas: "dejeuner", ordre: 0, aliment_id: "c9104", mange, prevu: null, portion: null },
    }]),
    retirer: (id: string) => magasin.ajouter(A, [{ table: "lignes_repas", action: "supprimer", cle: id }]),
    dejeuner: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && (appliquer(copie, file).journal["2026-12-28"]?.dejeuner ?? []).map((l) => [l.id, l.mange]);
    },
    pris: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && appliquer(copie, file).menus.courses["2026-12-28"];
    },
    cocher: (aliment: string, grammes: number) => magasin.ajouter(A, [demandeCourse("2026-12-28", aliment, grammes)]),
    /** Le plat du dîner de ce jour, à l'écran */
    diner: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && appliquer(copie, file).menus.semaines["2026-12-28"]?.["2026-12-29"]?.repas.diner?.r;
    },
    /** action : creer et ajuster viennent de l'appli, poser de l'utilisateur */
    prevoir: (r: string, action: "creer" | "ajuster" | "poser") => {
      const { copie, file } = magasin.lireEtat();
      if (!copie) throw new Error("pas de copie");
      const d = appliquer(copie, file);
      const valeur = { cible: 2000, repas: { diner: { r } } };
      const apres = { ...d.menus, semaines: { "2026-12-28": { "2026-12-29": valeur } } };
      return magasin.ajouter(A, action === "poser" ? [{ table: "menus_jours", action, cle: "2026-12-29", valeur }] : demandesAuto(d.menus, apres, d.menusLe, "2026-12-28"));
    },
    /** L'écran Sport s'ouvre : la semaine se prépare. Le résultat : ce qui est prévu samedi. */
    async ouvrirSport(auj = "2026-12-28") {
      const { copie, file } = magasin.lireEtat();
      if (!copie?.profil) throw new Error("pas de copie");
      const { sport, profil: p } = appliquer(copie, file);
      const apres = majSemaines(donneesSport(p as Profil, sport), auj, "2026-12-28");
      const demandes = demandesSemaines(sport.plansSport, apres, sport.semainesLe, auj);
      if (demandes.length) await magasin.ajouter(A, demandes);
      return { samedi: apres["2026-12-28"].jours["2027-01-02"].titre, demandes: demandes.map((d) => d.action) };
    },
    /** Ouvre les références, change ces champs, enregistre */
    async references(textes: Record<string, string>) {
      const { copie, file } = magasin.lireEtat();
      if (!copie?.profil) throw new Error("pas de copie");
      const { sport, profil: p } = appliquer(copie, file);
      const avant = textesReferences(donneesSport(p as Profil, sport));
      await magasin.ajouter(A, demandesReferences(avant, { ...avant, ...textes }, sport.references, "2026-12-28"));
    },
    squat: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && textesReferences(donneesSport(copie.profil as Profil, appliquer(copie, file).sport))["kg-squat-barre"];
    },
    /** Note une séance de squat, ou en annule une */
    async seance(id: string, kg: number | null) {
      const { copie, file } = magasin.lireEtat();
      if (!copie?.profil) throw new Error("pas de copie");
      const { sport, profil: p } = appliquer(copie, file);
      const carnet = { d: donneesSport(p as Profil, sport), lignes: sport.references, aujourdhui: "2026-12-28" };
      await magasin.ajouter(A, kg === null ? annulerSeance(carnet, sport.seances.find((s) => s.id === id)!)
        : noterSeance(carnet, { date: "2026-12-28", statut: "fait", type: "muscu", series: { "squat-barre": [{ kg, reps: 8, fait: true }] } }, id, new Date()).demandes);
    },
    seances: () => {
      const { copie, file } = magasin.lireEtat();
      return copie && appliquer(copie, file).sport.seances.map((s) => s.id);
    },
    enCours: () => {
      const { copie, file } = magasin.lireEtat();
      const e = copie && appliquer(copie, file).sport.enCours;
      return e ? { id: e.id, faites: e.donnees.exercices[0].series.map((s) => (s.fait ? s.kg : 0)) } : null;
    },
    /** Commence une séance de squat */
    async demarrer(id: string) {
      const { copie, file } = magasin.lireEtat();
      if (!copie?.profil) throw new Error("pas de copie");
      const d = donneesSport(copie.profil, appliquer(copie, file).sport);
      await magasin.ajouter(A, [demandeBrouillon(id, commencer(d, SEANCE, "2026-12-28", adaptation(d)))]);
    },
    /** Coche la série n */
    async cocherSerie(n: number, kg: number) {
      const { copie, file } = magasin.lireEtat();
      const e = copie && appliquer(copie, file).sport.enCours;
      if (!e) throw new Error("pas de séance en cours");
      await magasin.ajouter(A, [demandeBrouillon(e.id, changerSerie(e.donnees, "squat-barre", n, { kg, fait: true }))]);
    },
    async terminer(abandon = false) {
      const { copie, file } = magasin.lireEtat();
      if (!copie?.profil) throw new Error("pas de copie");
      const { sport } = appliquer(copie, file);
      if (!sport.enCours) throw new Error("pas de séance en cours");
      const { id, donnees } = sport.enCours;
      const carnet = { d: donneesSport(copie.profil, sport), lignes: sport.references, aujourdhui: "2026-12-28" };
      const lu = finir(donnees, {});
      if (!lu.donnees) throw new Error(lu.erreur);
      await magasin.ajouter(A, [demandeFermer(id), ...(abandon ? [] : noterSeance(carnet, lu.donnees, id, new Date()).demandes)]);
    },
    async tournoi(jour: string, joue: boolean) {
      const { copie, file } = magasin.lireEtat();
      if (copie) await magasin.ajouter(A, [demandeTournoi(appliquer(copie, file).sport.tournois, jour, joue)]);
    },
    aEnvoyer: () => nombreAEnvoyer(magasin.lireEtat().file, A),
    enAttente: () => magasin.lireEtat().file.filter((e) => e.etat === "attente").length,
  };
}

const SEANCE: SeancePrevue = { id: "plan-2026-12-28", type: "muscu", intensite: "intense", titre: "Bas du corps", mode: "salle", duree: 50, exercices: [{ id: "squat-barre", series: 3, reps: "8–10", repos: 150 }] };
const horloge = (heure: string) => vi.setSystemTime(new Date(heure));

beforeEach(() => {
  serveur = new FauxServeur();
  vi.stubGlobal("fetch", serveur.repondre);
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.useFakeTimers({ toFake: ["Date"] });
  horloge("2026-12-28T10:00:00.000Z");
});

describe("noter sans réseau", () => {
  it("gardé après la fermeture de l'appli, affiché, puis envoyé au retour du réseau", async () => {
    const avant = await ouvrir();
    await avant.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await avant.peser("2026-12-28", 84);
    await avant.vider(A);
    expect(avant.lireEtat().attente).toBe("reseau");

    const apres = await ouvrir(avant.disque);
    expect(apres.ecran()).toEqual([{ date: "2026-12-28", kg: 84 }]);
    expect(apres.enAttente()).toBe(1);
    expect(serveur.pesees()).toEqual([]);

    serveur.mode = "normal";
    await apres.vider(A);
    expect(apres.enAttente()).toBe(0);
    expect(apres.lireEtat().attente).toBeNull();
    expect(serveur.pesees()).toEqual([{ date: "2026-12-28", kg: 84 }]);
    expect(apres.ecran()).toEqual([{ date: "2026-12-28", kg: 84 }]); // toujours affichée avant la prochaine lecture
    await apres.synchroniser("2026-12-28");
    expect(apres.lireEtat().file).toEqual([]);
    expect(apres.ecran()).toEqual([{ date: "2026-12-28", kg: 84 }]);
  });

  it("coupure au pire moment : enregistré, mais la réponse se perd. Renvoyé sans doublon ni fausse alerte", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "reponse-perdue";
    await t.peser("2026-12-28", 84);
    await t.vider(A);
    expect(serveur.pesees()).toHaveLength(1);
    expect(t.enAttente()).toBe(1);
    serveur.mode = "normal";
    await t.vider(A);
    expect(t.lireEtat().file.map((e) => e.etat)).toEqual(["douteuse"]);
    expect(t.ecran()).toEqual([{ date: "2026-12-28", kg: 84 }]);
    await t.synchroniser("2026-12-28");
    expect(t.lireEtat().file).toEqual([]); // le compte l'avait bien : rien à dire
    expect(serveur.pesees()).toEqual([{ date: "2026-12-28", kg: 84 }]);
    expect(new Set(serveur.envoisPesees().flat().map((m) => m.id)).size).toBe(1);
    expect(serveur.envoisPesees()).toHaveLength(2);
  });

  it("dans l'ordre : poser, corriger, supprimer, reposer à la même milliseconde", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await t.peser("2026-12-28", 80);
    await t.peser("2026-12-28", 81);
    await t.supprimer("2026-12-28");
    expect(t.ecran()).toEqual([]);
    await t.peser("2026-12-28", 82);
    expect(t.ecran()).toEqual([{ date: "2026-12-28", kg: 82 }]);
    serveur.mode = "normal";
    serveur.heure += 60_000;
    await t.vider(A);
    expect(serveur.pesees()).toEqual([{ date: "2026-12-28", kg: 82 }]);
  });

  it("deux changements de la même ligne, réponse perdue : pas de fausse alerte", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "reponse-perdue";
    await t.peser("2026-12-28", 80);
    await t.peser("2026-12-28", 81);
    await t.vider(A);
    serveur.mode = "normal";
    await t.vider(A);
    await t.synchroniser("2026-12-28");
    expect(t.lireEtat().file).toEqual([]);
    expect(t.ecran()).toEqual([{ date: "2026-12-28", kg: 81 }]);
  });

  it("noté pendant un envoi : part juste après", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    await t.peser("2026-12-27", 80);
    const premier = t.vider(A);
    await t.peser("2026-12-28", 81);
    await Promise.all([premier, t.vider(A)]);
    expect(serveur.pesees()).toHaveLength(2);
    expect(t.enAttente()).toBe(0);
  });

  it("250 modifications : plusieurs envois, tout arrive", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    const jours = Array.from({ length: 250 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
    await t.ajouter(A, jours.map((cle) => ({ table: "pesees" as const, action: "poser" as const, cle, valeur: { kg: 80 } })));
    await t.vider(A);
    expect(serveur.envoisPesees().map((e) => e.length)).toEqual([100, 100, 50]);
    expect(serveur.pesees()).toHaveLength(250);
  });
});

describe("ce qui ne passe pas", () => {
  it("une modification illisible ne bloque pas les autres, et l'écran le dit", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    await t.peser("2026-12-26", 80);
    await t.peser("2026-12-27", 9999);
    await t.peser("2026-12-28", 81);
    await t.vider(A);
    expect(serveur.pesees().map((p) => p.kg)).toEqual([80, 81]);
    expect(t.lireEtat().file.filter((e) => e.etat === "refusee")).toHaveLength(1);
    expect(t.ecran()?.map((p) => p.kg)).toEqual([80, 81]);
    await t.oublierAvis(A);
    expect(t.lireEtat().file.filter((e) => e.etat === "refusee")).toEqual([]);
  });

  it("refusée par la base : dite aussi", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.refuserKg = 80;
    await t.peser("2026-12-28", 80);
    await t.vider(A);
    expect(t.lireEtat().file.map((e) => e.etat)).toEqual(["refusee"]);
  });

  it("session expirée : gardé, puis envoyé après la reconnexion", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.connecte = null;
    await t.peser("2026-12-28", 84);
    await t.vider(A);
    expect([t.lireEtat().attente, t.enAttente()]).toEqual(["session", 1]);
    serveur.connecte = A;
    await t.synchroniser("2026-12-28");
    expect([t.lireEtat().attente, t.enAttente(), serveur.pesees().length]).toEqual([null, 0, 1]);
  });
});

describe("plusieurs appareils et plusieurs comptes", () => {
  it.each([false, true])("la même pesée sur deux téléphones : la plus récente gagne, le perdant est prévenu (envoi déjà tenté : %s)", async (dejaTentee) => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    horloge("2026-12-28T10:01:00.000Z");
    await un.peser("2026-12-28", 84);
    if (dejaTentee) await un.vider(A);
    serveur.mode = "normal";
    serveur.heure = Date.parse("2026-12-28T10:05:00.000Z");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    horloge("2026-12-28T10:05:00.000Z");
    await deux.peser("2026-12-28", 86);
    await deux.vider(A);
    await un.vider(A);
    expect(serveur.pesees()).toEqual([{ date: "2026-12-28", kg: 86 }]);
    await un.synchroniser("2026-12-28");
    expect(un.lireEtat().file.map((e) => e.etat)).toEqual(["ignoree"]);
    expect(un.ecran()).toEqual([{ date: "2026-12-28", kg: 86 }]);
  });

  it("supprimée ici, corrigée avant là-bas : reste supprimée", async () => {
    serveur.lignes[A].set("2026-12-28", { quand: 0, kg: 85 });
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    await deux.peser("2026-12-28", 86);
    horloge("2026-12-28T10:00:05.000Z");
    serveur.heure += 60_000;
    await un.supprimer("2026-12-28");
    await un.vider(A);
    await deux.vider(A);
    expect(serveur.pesees()).toEqual([]);
  });

  it("téléphone en avance d'un an : ne gagne pas pour toujours", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    horloge("2027-12-28T10:00:00.000Z");
    await t.peser("2026-12-28", 84);
    await t.vider(A);
    horloge("2026-12-28T11:00:00.000Z"); // heure corrigée
    serveur.heure = Date.parse("2026-12-28T11:00:00.000Z");
    await t.peser("2026-12-28", 85);
    await t.vider(A);
    expect(serveur.pesees()).toEqual([{ date: "2026-12-28", kg: 85 }]);
  });

  it("un autre compte sur le même téléphone : ne voit rien et n'envoie rien du premier", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.connecte = null;
    await t.peser("2026-12-28", 84);
    await t.vider(A);
    serveur.connecte = B;
    await t.synchroniser("2026-12-28");
    expect(t.lireEtat().copie?.compte).toBe(B);
    expect(t.ecran()).toEqual([]);
    expect(serveur.pesees(B)).toEqual([]);
    serveur.connecte = A;
    await t.synchroniser("2026-12-28");
    expect(serveur.pesees(A)).toEqual([{ date: "2026-12-28", kg: 84 }]);
  });

  it("déconnexion : plus rien dans le téléphone, même si une lecture était en cours", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    await t.peser("2026-12-28", 84);
    const lire = serveur.lire;
    let laisser = () => {};
    serveur.lire = () => new Promise((r) => { laisser = () => void lire().then(r); });
    const enCours = t.synchroniser("2026-12-28");
    await vi.waitFor(() => expect(t.enAttente()).toBe(0));
    await new Promise((r) => setTimeout(r, 20));
    await t.effacerCompte(A);
    laisser();
    await enCours;
    expect(t.lireEtat()).toMatchObject({ copie: null, file: [], ouvertures: [] });
  });
});

describe("les repas", () => {
  it("un repas noté, corrigé, retiré puis remis sans réseau : pareil à l'écran et dans le compte", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await t.noter("a", 100);
    await t.noter("b", 50);
    for (const g of [1, 15, 150]) await t.noter("a", g, "corriger");
    await t.retirer("b");
    expect(t.dejeuner()).toEqual([["a", 150]]);
    await t.noter("b", 50); // « Annuler »
    expect(t.dejeuner()).toEqual([["a", 150], ["b", 50]]);
    expect(t.aEnvoyer()).toBe(2); // deux aliments, pas sept corrections
    serveur.mode = "normal";
    serveur.heure += 60_000;
    await t.vider(A);
    await t.synchroniser("2026-12-28");
    expect(t.lireEtat().file).toEqual([]);
    expect(t.dejeuner()).toEqual([["a", 150], ["b", 50]]);
  });

  it("retiré sur deux téléphones : pas de fausse alerte", async () => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    await un.noter("a", 100);
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    await deux.retirer("a");
    await deux.vider(A);
    await un.retirer("a");
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    expect(un.lireEtat().file).toEqual([]);
    expect(un.dejeuner()).toEqual([]);
  });

  it("corrigé ici, retiré là-bas entre-temps : reste retiré, et c'est dit", async () => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    await un.noter("a", 100);
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    serveur.heure += 60_000;
    await deux.retirer("a");
    await deux.vider(A);
    await un.noter("a", 200, "corriger");
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    expect(un.dejeuner()).toEqual([]);
    expect(un.lireEtat().file.map((e) => e.etat)).toEqual(["ignoree"]);
  });
});

describe("les menus", () => {
  it("la semaine créée sur deux téléphones sans réseau : la première arrivée reste, sans alerte", async () => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    await un.prevoir("porridge", "creer");
    expect(un.diner()).toBe("porridge");
    expect(un.aEnvoyer()).toBe(0); // préparé par l'appli : rien à annoncer
    await deux.prevoir("dahl", "creer");
    await deux.vider(A);
    await un.vider(A);
    expect(un.lireEtat().file.map((e) => e.etat)).toEqual(["douteuse"]); // le compte en a une autre : l'appli relit
    await un.synchroniser("2026-12-28");
    expect(un.lireEtat().file).toEqual([]);
    expect(un.diner()).toBe("dahl");
  });

  it("un plat changé à la main gagne sur un ajustement fait plus tard par un téléphone en retard", async () => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    await un.prevoir("porridge", "creer");
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    horloge("2026-12-28T10:10:00.000Z");
    serveur.heure = Date.parse("2026-12-28T10:10:00.000Z");
    await deux.prevoir("dahl", "poser");
    await deux.vider(A);
    horloge("2026-12-28T10:20:00.000Z");
    serveur.heure = Date.parse("2026-12-28T10:20:00.000Z");
    await un.prevoir("skyr-muesli", "ajuster"); // il n'a pas vu le changement
    expect(un.diner()).toBe("skyr-muesli");
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    expect([un.diner(), un.lireEtat().file.length]).toEqual(["dahl", 0]);
    await un.prevoir("skyr-muesli", "ajuster"); // cette fois sur la bonne version
    await un.vider(A);
    expect(serveur.jours[A].get("2026-12-29")?.v.repas.diner?.r).toBe("skyr-muesli");
  });

  it("changer un plat sans réseau, plusieurs fois : gardé, et compté une fois", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await t.prevoir("porridge", "creer");
    await t.prevoir("dahl", "poser");
    await t.prevoir("skyr-muesli", "poser");
    expect([t.diner(), t.aEnvoyer()]).toEqual(["skyr-muesli", 1]);
    serveur.mode = "normal";
    serveur.heure += 60_000;
    await t.vider(A);
    await t.synchroniser("2026-12-28");
    expect([t.diner(), t.lireEtat().file.length]).toEqual(["skyr-muesli", 0]);
  });
});

describe("la semaine de sport", () => {
  const sportif: Profil = { ...profil, sportReglages: { seances: 4, lieux: ["salle", "dehors"], niveauMuscu: "pratique", niveauCourse: "pratique", debut: "2026-12-21" } };
  beforeEach(() => { serveur.blocs[A].profil = sportif; });

  it("préparée sur deux téléphones sans réseau : une seule reste, sans alerte, et plus rien à refaire", async () => {
    const [un, deux] = [await ouvrir(), await ouvrir()];
    await un.synchroniser("2026-12-28");
    await deux.synchroniser("2026-12-28");
    expect((await un.ouvrirSport()).demandes).toEqual(["creer"]);
    expect((await deux.ouvrirSport()).demandes).toEqual(["creer"]);
    expect(un.aEnvoyer()).toBe(0);
    await un.vider(A);
    await deux.vider(A);
    await deux.synchroniser("2026-12-28");
    expect([deux.lireEtat().file, (await deux.ouvrirSport()).demandes]).toEqual([[], []]);
  });

  it("un tournoi coché sans réseau change la semaine tout de suite, puis sur l'autre téléphone, et se décoche", async () => {
    const [un, deux] = [await ouvrir(), await ouvrir()];
    await un.synchroniser("2026-12-28");
    await un.ouvrirSport();
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await un.tournoi("2027-01-02", true);
    expect(await un.ouvrirSport()).toEqual({ samedi: "Tournoi de padel", demandes: ["ajuster"] });
    expect(un.aEnvoyer()).toBe(1); // le tournoi compte, pas la semaine refaite par l'appli
    serveur.mode = "normal";
    await un.vider(A);
    await deux.synchroniser("2026-12-28");
    expect(await deux.ouvrirSport()).toEqual({ samedi: "Tournoi de padel", demandes: [] });
    await deux.tournoi("2027-01-02", false);
    expect((await deux.ouvrirSport()).samedi).not.toBe("Tournoi de padel");
    await deux.vider(A);
    await un.synchroniser("2026-12-28");
    const fin = await un.ouvrirSport();
    expect([fin.samedi === "Tournoi de padel", fin.demandes, un.lireEtat().file]).toEqual([false, [], []]);
  });

  it("une charge saisie sans réseau : visible tout de suite, gardée app fermée, puis sur l'autre téléphone ; vidée, elle ne revient pas", async () => {
    const [un, deux] = [await ouvrir(), await ouvrir()];
    await un.synchroniser("2026-12-28");
    await un.ouvrirSport();
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await un.references({ "kg-squat-barre": "80", "reps-squat-barre": "8" });
    expect([un.squat(), un.aEnvoyer(), (await un.ouvrirSport()).demandes]).toEqual(["80", 1, ["ajuster"]]);
    const rouvert = await ouvrir(un.disque);
    expect(rouvert.squat()).toBe("80");
    serveur.mode = "normal";
    await rouvert.vider(A);
    // Une séance a appris mieux entre-temps ; vider le champ oublie les deux
    serveur.references[A].set("squat-barre", { ...serveur.references[A].get("squat-barre")!, seance: { kg: 90, reps: 8, date: "2026-12-29" }, seance_le: "2026-12-28T09:00:00.000Z" });
    await deux.synchroniser("2026-12-28");
    expect(deux.squat()).toBe("90");
    horloge("2026-12-28T10:10:00.000Z");
    await deux.references({ "kg-squat-barre": "", "reps-squat-barre": "" });
    await deux.vider(A);
    await rouvert.synchroniser("2026-12-28");
    expect([deux.squat(), rouvert.squat(), rouvert.lireEtat().file]).toEqual(["", "", []]);
    expect(serveur.blocs[A].profil).toEqual(sportif); // le profil n'a pas bougé
  });

  it("séance notée sans réseau, appli fermée, puis annulée sur l'autre téléphone : l'ancienne charge revient partout", async () => {
    const [un, deux] = [await ouvrir(), await ouvrir()];
    await un.synchroniser("2026-12-28");
    await un.references({ "kg-squat-barre": "60", "reps-squat-barre": "8" });
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    horloge("2026-12-28T10:10:00.000Z");
    await un.seance("s1", 350); // tapé de travers
    expect([un.squat(), un.seances(), un.aEnvoyer()]).toEqual(["350", ["s1"], 1]); // la séance compte, pas ce qu'elle apprend
    const rouvert = await ouvrir(un.disque);
    expect([rouvert.squat(), rouvert.seances()]).toEqual(["350", ["s1"]]);
    serveur.mode = "normal";
    serveur.heure = Date.parse("2026-12-28T10:11:00.000Z");
    await rouvert.vider(A);
    await deux.synchroniser("2026-12-28");
    expect([deux.squat(), deux.seances()]).toEqual(["350", ["s1"]]);
    horloge("2026-12-28T10:20:00.000Z");
    serveur.heure = Date.parse("2026-12-28T10:20:00.000Z");
    await deux.seance("s1", null);
    expect([deux.squat(), deux.seances()]).toEqual(["60", []]);
    await deux.vider(A);
    await rouvert.synchroniser("2026-12-28");
    expect([rouvert.squat(), rouvert.seances(), rouvert.lireEtat().file]).toEqual(["60", [], []]);
    expect(serveur.blocs[A].profil).toEqual(sportif);
  });

  it("notée puis annulée avant tout envoi : rien ne reste", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await t.seance("s1", 80);
    await t.seance("s1", null);
    expect([t.squat(), t.seances()]).toEqual(["", []]);
    serveur.mode = "normal";
    serveur.heure += 60_000;
    await t.vider(A);
    await t.synchroniser("2026-12-28");
    expect([t.squat(), t.seances(), t.lireEtat().file]).toEqual(["", [], []]);
  });

  describe("la séance en cours", () => {
    const heure = (h: string) => { horloge(`2026-12-28T${h}:00.000Z`); serveur.heure = Date.parse(`2026-12-28T${h}:00.000Z`); };
    async function deuxTelephones() {
      const deux = [await ouvrir(), await ouvrir()];
      for (const t of deux) await t.synchroniser("2026-12-28");
      return deux;
    }

    it("chaque série est gardée sans réseau, appli fermée. Une seule version attend dans la file.", async () => {
      const [un] = await deuxTelephones();
      serveur.mode = "coupe";
      await un.demarrer("s1");
      for (const n of [0, 1, 2]) await un.cocherSerie(n, 80 + n);
      expect([un.enAttente(), un.aEnvoyer()]).toEqual([1, 1]);
      const rouvert = await ouvrir(un.disque);
      expect(rouvert.enCours()).toEqual({ id: "s1", faites: [80, 81, 82] });
      serveur.mode = "normal";
      await rouvert.vider(A);
      expect(serveur.enCours[A]?.v.exercices[0].series.map((s) => s.kg)).toEqual([80, 81, 82]);
      expect(serveur.enCours[B]).toBeNull();
    });

    it("commencée sur le téléphone, reprise et finie sur l'ordinateur : une seule séance, et la charge est retenue", async () => {
      const [tel, ordi] = await deuxTelephones();
      await tel.demarrer("s1");
      await tel.cocherSerie(0, 85);
      await tel.vider(A);
      await ordi.synchroniser("2026-12-28");
      expect(ordi.enCours()).toEqual({ id: "s1", faites: [85, 0, 0] });
      heure("10:10");
      await ordi.cocherSerie(1, 90);
      await ordi.terminer();
      await ordi.vider(A);
      await tel.synchroniser("2026-12-28");
      expect([tel.enCours(), tel.seances(), tel.squat(), tel.lireEtat().file]).toEqual([null, ["s1"], "90", []]);
    });

    it("une série envoyée en retard ne fait pas revenir une séance finie ailleurs", async () => {
      const [un, deux] = await deuxTelephones();
      await un.demarrer("s1");
      await un.vider(A);
      await deux.synchroniser("2026-12-28");
      heure("10:10");
      await deux.terminer();
      await deux.vider(A);
      heure("10:20"); // plus tard, mais sans savoir qu'elle est finie
      await un.cocherSerie(0, 70);
      await un.vider(A);
      await un.synchroniser("2026-12-28");
      expect([serveur.enCours[A], un.enCours(), un.seances()]).toEqual([null, null, ["s1"]]);
    });

    it("finie sur deux téléphones sans réseau : une seule séance, la plus récente", async () => {
      const [un, deux] = await deuxTelephones();
      await un.demarrer("s1");
      await un.vider(A);
      await deux.synchroniser("2026-12-28");
      serveur.mode = "coupe";
      await un.cocherSerie(0, 70);
      await un.terminer();
      heure("10:10");
      await deux.cocherSerie(0, 75);
      await deux.terminer();
      heure("10:11");
      serveur.mode = "normal";
      await deux.vider(A);
      await un.vider(A);
      for (const t of [un, deux]) {
        await t.synchroniser("2026-12-28");
        expect([t.enCours(), t.seances(), t.squat()]).toEqual([null, ["s1"], "75"]);
      }
    });

    it("abandonnée, puis une autre commencée ailleurs : finir la vieille n'efface pas la nouvelle", async () => {
      const [un, deux] = await deuxTelephones();
      await un.demarrer("s1");
      await un.vider(A);
      await deux.synchroniser("2026-12-28");
      heure("10:10");
      await deux.terminer(true);
      await deux.demarrer("s2");
      await deux.vider(A);
      heure("10:20");
      await un.terminer(true);
      await un.vider(A);
      await un.synchroniser("2026-12-28");
      expect([un.enCours()?.id, un.seances()]).toEqual(["s2", []]);
    });

    it("la coupure arrive pendant l'envoi : rien n'est perdu, rien n'est doublé", async () => {
      const [un] = await deuxTelephones();
      await un.demarrer("s1");
      serveur.mode = "reponse-perdue";
      await un.cocherSerie(0, 70);
      await un.vider(A);
      await un.terminer();
      await un.vider(A);
      serveur.mode = "normal";
      await un.vider(A);
      await un.synchroniser("2026-12-28");
      expect([un.enCours(), un.seances(), un.squat(), un.lireEtat().file]).toEqual([null, ["s1"], "70", []]);
    });

    it("« Repartir de zéro » pendant une séance : elle ne revient pas", async () => {
      const [un] = await deuxTelephones();
      serveur.mode = "coupe";
      await un.demarrer("s1");
      await un.effacerCompte(A);
      serveur.mode = "normal";
      await un.vider(A);
      await un.synchroniser("2026-12-28");
      expect([serveur.enCours[A], un.enCours()]).toEqual([null, null]);
    });
  });

  it("deux téléphones refont la semaine pour des raisons différentes : le dernier voit tout et la refait bien", async () => {
    const [un, deux] = [await ouvrir(), await ouvrir()];
    await un.synchroniser("2026-12-28");
    await un.ouvrirSport();
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    await deux.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await un.tournoi("2027-01-02", true);
    await un.ouvrirSport();
    serveur.mode = "normal";
    serveur.blocs[A].profil = { ...sportif, sportReglages: { ...sportif.sportReglages!, seances: 2 } }; // réglage changé ailleurs
    await deux.synchroniser("2026-12-28");
    expect((await deux.ouvrirSport()).demandes).toEqual(["ajuster"]);
    await deux.vider(A);
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    expect(await un.ouvrirSport()).toEqual({ samedi: "Tournoi de padel", demandes: ["ajuster"] });
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    expect((await un.ouvrirSport()).demandes).toEqual([]);
  });
});

describe("les courses", () => {
  it("cochées au magasin sans réseau, appli fermée puis rouverte : rien ne se perd", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-28");
    serveur.mode = "coupe";
    await t.cocher("riz", 300);
    await t.cocher("lait", 1000);
    await t.cocher("riz", 0); // coché par erreur
    await t.vider(A);
    const rouvert = await ouvrir(t.disque);
    expect([rouvert.pris(), rouvert.aEnvoyer()]).toEqual([{ lait: 1000 }, 2]);
    serveur.mode = "normal";
    serveur.heure += 60_000;
    await rouvert.vider(A);
    await rouvert.synchroniser("2026-12-28");
    expect([rouvert.pris(), rouvert.lireEtat().file.length]).toEqual([{ lait: 1000 }, 0]);
  });
  it("à deux téléphones : deux articles s'additionnent, le même suit le plus récent", async () => {
    const un = await ouvrir();
    await un.synchroniser("2026-12-28");
    const deux = await ouvrir();
    await deux.synchroniser("2026-12-28");
    await un.cocher("riz", 300);
    await un.cocher("lait", 1000);
    horloge("2026-12-28T10:30:00.000Z");
    serveur.heure = Date.parse("2026-12-28T10:30:00.000Z");
    await deux.cocher("riz", 0);
    await deux.cocher("oeufs", 360);
    await deux.vider(A);
    await un.vider(A);
    await un.synchroniser("2026-12-28");
    await deux.synchroniser("2026-12-28");
    expect(un.pris()).toEqual({ lait: 1000, oeufs: 360 });
    expect(deux.pris()).toEqual(un.pris());
  });
});

describe("la copie", () => {
  it("une lecture plus ancienne, arrivée en retard, ne remplace pas la plus récente", async () => {
    const t = await ouvrir();
    const ancienne = await serveur.lire();
    await t.peser("2026-12-28", 84);
    await t.vider(A);
    await t.garderCopie(await serveur.lire());
    await t.garderCopie(ancienne);
    expect(t.ecran()).toEqual([{ date: "2026-12-28", kg: 84 }]);
  });

  it("téléphone qui ne peut rien garder : ajouter échoue, l'écran enverra directement", async () => {
    const t = await ouvrir({ open: () => { throw new Error("bloqué"); } } as unknown as IDBFactory);
    expect(t.lireEtat()).toMatchObject({ pret: true, copie: null });
    await expect(t.peser("2026-12-28", 84)).rejects.toThrow();
  });
});

describe("la flamme", () => {
  it("les jours ouverts sans réseau comptent, dans l'ordre", async () => {
    const t = await ouvrir();
    await t.synchroniser("2026-12-26");
    expect(serveur.blocs[A].flamme.serie).toBe(4);
    serveur.mode = "coupe";
    await t.synchroniser("2026-12-27");
    await t.synchroniser("2026-12-28");
    serveur.mode = "normal";
    await t.synchroniser("2026-12-29");
    expect(serveur.blocs[A].flamme).toMatchObject({ serie: 7, dernier: "2026-12-29", jokers: 1 });
    expect(t.lireEtat().ouvertures).toEqual([]);
  });

  it("un téléphone resté hors ligne ne casse pas la flamme tenue sur un autre", async () => {
    const vieux = await ouvrir();
    await vieux.synchroniser("2026-12-26");
    serveur.mode = "coupe";
    await vieux.synchroniser("2026-12-30");
    serveur.mode = "normal";
    serveur.blocs[A].flamme = { serie: 9, record: 9, jokers: 1, dernier: "2026-12-31", message: null };
    await vieux.synchroniser("2026-12-31");
    expect(serveur.blocs[A].flamme.serie).toBe(9);
  });
});

describe("« Ce qu'on remarque » dans le téléphone", () => {
  const CONNECTE = "2026-12-01T08:00:00.000Z";
  const remarques = (compte: string, historique: string | null) => ({ compte, date: "2026-12-27", historique, liste: ["On remarque…"], details: [], nuits: 30, recups: 30, depuis: null });
  const etatWhoop = (connecteLe: string) => ({ connecteLe, derniereSynchro: connecteLe, aRenouveler: false, annulees: [] });

  it("un téléphone d'avant garde sa file en passant à la nouvelle base", async () => {
    serveur = new FauxServeur();
    const disque = new IDBFactory();
    await new Promise<void>((fini, rate) => {
      const q = disque.open("coach", 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore("file", { keyPath: "numero", autoIncrement: true }).add({ compte: A, etat: "attente", modification: { id: crypto.randomUUID(), table: "pesees", action: "poser", cle: "2026-12-28", valeur: { kg: 80 }, quand: "2026-12-28T08:00:00.000Z" } });
        q.result.createObjectStore("copie");
        q.result.createObjectStore("ouvertures", { keyPath: ["compte", "jour"] });
      };
      q.onsuccess = () => { q.result.close(); fini(); };
      q.onerror = () => rate(q.error);
    });
    const t = await ouvrir(disque);
    expect(t.lireEtat().file).toHaveLength(1);
    const { garderRemarques, lireRemarques } = await import("@/lib/horsligne/remarques");
    await garderRemarques(remarques(A, null));
    expect((await lireRemarques(A))?.liste).toHaveLength(1);
  });

  it("partent avec Whoop, et avec le compte ; celles d'un autre compte restent", async () => {
    serveur = new FauxServeur();
    const t = await ouvrir();
    const { garderRemarques, lireRemarques } = await import("@/lib/horsligne/remarques");
    const lu = await serveur.lire();
    await garderRemarques(remarques(lu.compte, CONNECTE));
    await t.garderCopie({ ...lu, whoopEtat: etatWhoop(CONNECTE) });
    expect(await lireRemarques(lu.compte)).not.toBeNull();
    await t.garderCopie({ ...lu, lueLe: new Date(Date.parse(lu.lueLe) + 1000).toISOString(), whoopEtat: null });
    expect(await lireRemarques(lu.compte)).toBeNull();
    // Sans Whoop : elles ne dépendent que du compte
    await garderRemarques(remarques(lu.compte, null));
    await garderRemarques(remarques("un-autre", null));
    await t.effacerCompte(lu.compte);
    expect([await lireRemarques(lu.compte), (await lireRemarques("un-autre"))?.compte]).toEqual([null, "un-autre"]);
  });
});
