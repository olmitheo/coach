import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { formeProfil } from "@/lib/formes/profil";
import { formeDemandeNotifications, RAPPELS_MAX } from "@/lib/formes/rappels";
import { rappelsAPrevoir } from "@/lib/notifications/rappels";
import { borner, lireReglages, RAPPELS, reglagesRappels } from "@/lib/notifications/reglages";
import { planDeLaSemaine } from "@/lib/sport/semaine";
import type { DonneesSport, JournalNote, Pesee, Profil, RappelId } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De } from "./profils-inventes";
import { inventerSportif } from "./sport-invente";

const NOMBRE = 500;
const ancien = new AncienMoteur();
const FUSEAU = Intl.DateTimeFormat().resolvedOptions().timeZone;
const ID_COMPTE = "11111111-1111-4111-8111-111111111111";
const HEURES = ["08:00", "12:30", "16:55", "17:00", "21:59"];

function inventerReglages(de: De): Profil["notifications"] {
  if (de.chance(0.2)) return undefined;
  const rappels = Object.fromEntries(RAPPELS.filter(() => de.chance(0.6)).map((r) => [r.id, { on: de.chance(0.7), heure: r.heure && de.parmi(HEURES) }]));
  return { active: true, rappels, ...(de.chance(0.5) ? { joursPesee: ["mar", "dim"] } : {}) };
}

const repas = [{ id: "riz", mange: 100 }] as unknown as NonNullable<JournalNote[string]["dejeuner"]>;

describe("les rappels à venir", () => {
  it(`mêmes rappels que l'ancienne appli sur ${NOMBRE} personnes inventées`, () => {
    const vus = new Set<string>();
    for (let g = 1; g <= NOMBRE; g += 1) {
      const de = new De(g * 7);
      const { donnees, moment } = inventerSportif(g);
      const auj = moment.jour;
      const d: DonneesSport = { ...donnees, profil: { ...donnees.profil, notifications: inventerReglages(de) } };
      const jours = [0, 1, 2, 3].map((i) => ajouterJours(auj, i));
      const journal = Object.fromEntries(jours.filter(() => de.chance(0.5)).map((j) => [j, { ...(de.chance(0.6) ? { dejeuner: repas } : {}), ...(de.chance(0.6) ? { diner: repas } : {}) }])) as JournalNote;
      const pesees: Pesee[] = jours.filter(() => de.chance(0.4)).map((date) => ({ date, kg: 80 }));
      const bilanVu = de.chance(0.3) ? ajouterJours(lundiDe(auj), 6) : null;
      const [a, m, j] = auj.split("-").map(Number);
      const maintenant = new Date(a, m - 1, j, moment.heure, 30).getTime();

      // La semaine d'abord : l'ancienne appli la refait au milieu du calcul si son format est vieux
      const avant = ancien.calculer({ ...d, journal, pesees, bilanVu }, moment, "(planDeLaSemaine(lundiDe(cleDuJour())), rappelsAPrevoir())") as { lien: string }[];
      const plansSport = planDeLaSemaine(d, auj, lundiDe(auj))?.plansSport ?? d.plansSport;
      const liste = rappelsAPrevoir({ d: { ...d, plansSport }, journal, pesees, bilanVu }, auj, maintenant, FUSEAU);
      memeResultat(`rappels ${g}`, avant.map((r) => ({ ...r, lien: r.lien.replace("#", "/") })), liste.filter((r) => r.type !== "felicitation"));

      expect(liste.length).toBeLessThanOrEqual(RAPPELS_MAX);
      expect(formeDemandeNotifications.safeParse({ compte: ID_COMPTE, action: "programmer", rappels: liste }).success, `forme ${g}`).toBe(true);
      liste.forEach((r) => vus.add(r.type));
    }
    for (const type of ["dejeuner", "diner", "seance", "pesee", "bilan"]) expect([...vus]).toContain(type);
  });

  const base = inventerSportif(3).donnees;
  const AUJ = "2026-12-28";
  const midi = new Date(2026, 11, 28, 12).getTime();
  const prevoir = (profil: Partial<Profil>, seances: DonneesSport["seances"] = [], quand = midi) =>
    rappelsAPrevoir({ d: { ...base, seances, profil: { ...base.profil, parcours: null, ...profil } }, journal: {}, pesees: [], bilanVu: null }, AUJ, quand, FUSEAU);
  const eteints = Object.fromEntries(RAPPELS.map((r) => [r.id, { on: false }])) as Record<RappelId, { on: boolean }>;

  it("tout éteint : une liste vide", () => expect(prevoir({ notifications: { active: true, rappels: eteints } })).toEqual([]));

  it("un palier et un record récents : une félicitation chacun, jamais les anciens", () => {
    const parcours = { debut: "2026-12-01", felicitation: { palier: 1, date: AUJ, poids: 81.5 }, atteint: null } as unknown as Profil["parcours"];
    const seance = (id: string, noteeLe: string, records?: string[]) => ({ id, date: AUJ, statut: "fait", type: "muscu", noteeLe, records }) as DonneesSport["seances"][number];
    const ilYA = (heures: number) => new Date(midi - heures * 3_600_000).toISOString();
    const seances = [seance("a", ilYA(1), ["Squat : 80 kg"]), seance("b", ilYA(40), ["Squat : 70 kg"]), seance("c", ilYA(2))];
    const bravo = (l: ReturnType<typeof prevoir>) => l.filter((r) => r.type === "felicitation").map((r) => r.cle);
    expect(bravo(prevoir({ parcours }, seances))).toEqual(["palier-2026-12-01-1", "record-a"]);
    expect(bravo(prevoir({ parcours, notifications: { rappels: { felicitations: { on: false } } } }, seances))).toEqual([]);
    expect(bravo(prevoir({ parcours }, seances, midi + 48 * 3_600_000))).toEqual([]);
  });
});

describe("l'écran verrouillé", () => {
  it("une félicitation ne montre jamais un poids, une charge ni une allure", () => {
    const { donnees } = inventerSportif(3);
    const AUJ = "2026-12-28";
    const quand = new Date(2026, 11, 28, 12).getTime();
    const parcours = { debut: "2026-12-01", felicitation: { palier: 1, date: AUJ, poids: 81.5 }, atteint: { date: AUJ, poids: 78.2 } } as unknown as Profil["parcours"];
    const seance = { id: "a", date: AUJ, statut: "fait", type: "muscu", noteeLe: new Date(quand - 3_600_000).toISOString(), records: ["Squat : 80 kg × 5 (avant 75 kg)"] } as DonneesSport["seances"][number];
    const liste = rappelsAPrevoir({ d: { ...donnees, seances: [seance], profil: { ...donnees.profil, parcours } }, journal: {}, pesees: [], bilanVu: null }, AUJ, quand, FUSEAU)
      .filter((r) => r.type === "felicitation");
    expect(liste.map((r) => r.cle).sort()).toEqual(["objectif-2026-12-01", "palier-2026-12-01-1", "record-a"]);
    for (const r of liste) expect(r.texte).not.toMatch(/\d|kg/);
  });
});

describe("les réglages des rappels", () => {
  it("jamais avant 8 h ni à partir de 22 h, et une heure illisible ne casse rien", () => {
    expect(["07:59", "00:00", "08:00", "21:59", "22:00", "23:30", "", "25:00", "8h", null].map((h) => borner(h, "14:00")))
      .toEqual(["08:00", "08:00", "08:00", "21:59", "21:59", "21:59", "14:00", "14:00", "14:00", "14:00"]);
  });

  it("le formulaire garde les heures des rappels éteints et les réglages passent le contrôle du profil", () => {
    const avant = reglagesRappels({});
    expect(avant.active).toBe(false);
    const champs = new FormData();
    champs.set("diner", "on");
    champs.set("heure-diner", "23:15");
    champs.set("heure-dejeuner", "13:10");
    champs.append("jour-pesee", "mer");
    const apres = lireReglages(champs, avant);
    expect(apres.rappels.diner).toEqual({ on: true, heure: "21:59" });
    expect(apres.rappels.dejeuner).toEqual({ on: false, heure: "13:10" });
    expect(apres.rappels.seance).toEqual({ on: false, heure: "18:00" });
    expect(apres.joursPesee).toEqual(["mer"]);
    expect(formeProfil.shape.notifications.safeParse(apres).success).toBe(true);
    expect(reglagesRappels({ notifications: apres })).toEqual(apres);
  });
});

describe("ce que le serveur accepte", () => {
  const abonner = (endpoint: string) => formeDemandeNotifications.safeParse({
    compte: ID_COMPTE, action: "abonner", endpoint, p256dh: "B".repeat(87), auth: "a".repeat(22), fuseau: "Europe/Paris",
  }).success;

  it("seulement les adresses d'Apple, Google et Mozilla", () => {
    for (const bonne of ["https://web.push.apple.com/abc", "https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc"]) expect(abonner(bonne), bonne).toBe(true);
    for (const mauvaise of ["http://web.push.apple.com/abc", "https://autre.test/abc", "https://push.apple.com.autre.test/a", "https://autre.test/.push.apple.com", "https://xfcm.googleapis.com/a", "https://127.0.0.1/a"])
      expect(abonner(mauvaise), mauvaise).toBe(false);
  });

  it("jamais un lien vers un autre site", () => {
    const rappel = { cle: "a", type: "bilan", quand: "2026-12-28T10:00:00.000Z", expire: "2026-12-28T12:00:00.000Z", fuseau: "Europe/Paris", titre: "t", texte: "t" };
    const passe = (lien: string) => formeDemandeNotifications.safeParse({ compte: ID_COMPTE, action: "programmer", rappels: [{ ...rappel, lien }] }).success;
    expect(["/", "/bilan"].every(passe)).toBe(true);
    expect(["//autre.test", "https://autre.test", "/a/b", "javascript:x", ""].some(passe)).toBe(false);
  });
});
