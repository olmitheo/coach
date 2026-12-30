import { describe, expect, it } from "vitest";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { adaptation, arrondiMateriel, hautFourchette, semaineAAlleger } from "@/lib/sport/adaptation";
import { lireAllure, lireDuree, RESSENTIS, texteAllure, texteDuree, TYPES_REELS } from "@/lib/sport/bases";
import { courseDeconseillee, douleursActives, exerciceDouloureux, JOURS_DOULEUR, ZONES_DOULEUR } from "@/lib/sport/douleurs";
import { CATEGORIES_EXERCICES, EXERCICES_LISTE, LIEUX, lieuxPoidsDuCorps } from "@/lib/sport/exercices";
import { niveauAccepte, niveauPlusTard, propositionNiveau } from "@/lib/sport/niveaux";
import { modeMuscu, NIVEAUX_PREF, NIVEAUX_SPORT, preferencesSport, sportDur, sportFacile, TYPES_PREF } from "@/lib/sport/preferences";
import { recordsDe } from "@/lib/sport/records";
import { besoinTest, EXERCICES_REFERENCE, referenceSport } from "@/lib/sport/references";
import { STYLES_PHASE, texteRepos, VOLUME_MUSCU } from "@/lib/sport/seances";
import { VERSION_PLAN } from "@/lib/sport/semaine";
import { couleurRecup, nomSportWhoop } from "@/lib/sport/whoop";
import type { DonneesSport, Profil, ReglagesSport, Seance } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { inventerSportif, NOMBRE_SPORTIFS } from "./sport-invente";

const NOMBRE = NOMBRE_SPORTIFS;
const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };

describe("sport : mêmes données que l'ancienne appli", () => {
  it("exercices, lieux, niveaux, textes", () => {
    expect(EXERCICES_LISTE).toHaveLength(60);
    memeResultat("tables", ancien.calculer({}, MOMENT, `[EXERCICES_LISTE, LIEUX, CATEGORIES_EXERCICES, NIVEAUX_SPORT, TYPES_PREF, NIVEAUX_PREF, TYPES_REELS, RESSENTIS,
      ZONES_DOULEUR, JOURS_DOULEUR, EXERCICES_REFERENCE, STYLES_PHASE, VOLUME_MUSCU, VERSION_PLAN]`),
    [EXERCICES_LISTE, LIEUX, CATEGORIES_EXERCICES, NIVEAUX_SPORT, TYPES_PREF, NIVEAUX_PREF, TYPES_REELS, RESSENTIS,
      ZONES_DOULEUR, JOURS_DOULEUR, EXERCICES_REFERENCE, STYLES_PHASE, VOLUME_MUSCU, VERSION_PLAN]);
    const textes = ["5:30", "5'30", "12h05", "", "abc", "25:30", "1:02:30", "1h02:30", "99:99", "5 : 45"];
    const nombres = [0, 30, 59.6, 60, 90, 299.7, 330, 3600, 3725, 119.5];
    memeResultat("textes", ancien.calculer({}, MOMENT, "[args[0].map((t) => [lireAllure(t), lireDuree(t)]), args[1].map((n) => [texteAllure(n), texteDuree(n), texteRepos(n), arrondiMateriel(n), arrondiMateriel(n, true)]), ['8–10', '12', '45 s', '30 s par côté', '', null].map(hautFourchette)]", [textes, nombres]),
      [textes.map((t) => [lireAllure(t), lireDuree(t)]), nombres.map((n) => [texteAllure(n), texteDuree(n), texteRepos(n), arrondiMateriel(n), arrondiMateriel(n, true)]), ["8–10", "12", "45 s", "30 s par côté", "", undefined].map(hautFourchette)]);
    const sports = ["padel", "walking", "Track & Field", "hot-yoga", "dog_walking", "obstacle course racing", "trail running", "", null, "zzz"];
    memeResultat("noms Whoop", ancien.calculer({}, MOMENT, "args.map(nomSportWhoop)", sports), sports.map(nomSportWhoop));
    memeResultat("couleurs", ancien.calculer({}, MOMENT, "[0, 33, 34, 66, 67, 100].map(couleurRecup)"), [0, 33, 34, 66, 67, 100].map(couleurRecup));
  });
});

describe(`sport : mêmes résultats sur ${NOMBRE} sportifs inventés`, () => {
  it("références, adaptation, préférences, douleurs, records, niveaux", () => {
    const vus: Record<string, number> = { hausse: 0, baisse: 0, garde: 0, douleur: 0, remplace: 0, allure: 0, niveau: 0, test: 0, allegee: 0 };
    for (let g = 1; g <= NOMBRE; g += 1) {
      const { donnees: d, moment } = inventerSportif(g);
      const auj = moment.jour;
      const lundi = lundiDe(auj);
      const adapt = adaptation(d);
      const test = besoinTest(d, 3);
      const niveau = propositionNiveau(d, auj);
      const p = d.profil;
      memeResultat(`calculs ${g}`, ancien.calculer(d, moment, `(() => { const lundi = lundiDe(cleDuJour()); return [adaptation(), referenceSport(), besoinTest(3), propositionNiveau(), semaineAAlleger(lundi),
        preferencesSport(), modeMuscu(), sportFacile(), sportDur(), lieuxPoidsDuCorps(), douleursActives(), courseDeconseillee(cleDuJour()), EXERCICES_LISTE.map((e) => exerciceDouloureux(e.id, cleDuJour())), recordsDe(etat.seances)]; })()`),
      [adapt, referenceSport(d), test, niveau, semaineAAlleger(d.seances, lundi),
        preferencesSport(p), modeMuscu(p), sportFacile(p), sportDur(p), lieuxPoidsDuCorps(p), douleursActives(d.seances, auj), courseDeconseillee(d.seances, auj), EXERCICES_LISTE.map((e) => exerciceDouloureux(d.seances, e.id, auj)), recordsDe(d.seances)]);
      Object.values(adapt.charges).forEach((c) => { if (c.raison) vus[c.raison] += 1; });
      if (Object.values(adapt.poids).some((x) => x.remplace)) vus.remplace += 1;
      if (adapt.course.facile || adapt.course.fractionne) vus.allure += 1;
      if (niveau) vus.niveau += 1;
      if (test) vus.test += 1;
      if (semaineAAlleger(d.seances, lundi)) vus.allegee += 1;
    }
    for (const [cas, combien] of Object.entries(vus)) expect(combien, cas).toBeGreaterThan(NOMBRE / 400);
  });
});

describe("cas limites du sport", () => {
  const reglages: ReglagesSport = { seances: 4, lieux: ["salle"], niveauMuscu: "pratique", niveauCourse: "pratique", debut: "2026-11-02", references: { course: {}, muscu: {} } };
  const profil: Profil = { sexe: "femme", age: 40, taille: 170, poids: 80, objectif: "maintien", rythme: "normal", travail: "assis", sport: "3-4", sportReglages: reglages };
  const lundi = "2026-12-28";
  const faciles: Seance[] = [1, 2, 3].flatMap((k) => [0, 2].map((i) => ({ id: `f${k}${i}`, date: ajouterJours(lundi, -7 * k + i), statut: "fait", type: "muscu", ressenti: "facile" })));

  it("niveau supérieur : proposé de nouveau 14 jours après, pas 13", () => {
    const avec = (vue: string): DonneesSport => ({ profil: { ...profil, sportReglages: { ...reglages, propositionVue: { muscu: vue } } }, seances: faciles, tournois: [], plansSport: {} });
    expect(propositionNiveau(avec("2026-12-15"), lundi)).toBeNull();
    expect(propositionNiveau(avec("2026-12-14"), lundi)).toMatchObject({ discipline: "muscu", suivant: "habitue" });
  });
  it("niveau supérieur : accepté ou remis à plus tard, le reste des réglages ne change pas", () => {
    const d: DonneesSport = { profil: { ...profil, sportReglages: { ...reglages, propositionVue: { course: "2026-01-01" } } }, seances: faciles, tournois: [], plansSport: {} };
    const n = propositionNiveau(d, lundi)!;
    const apres = (p: Profil, jour = lundi) => propositionNiveau({ ...d, profil: p }, jour);
    const oui = niveauAccepte(d.profil, n, lundi);
    expect(oui).toEqual({ ...d.profil, sportReglages: { ...d.profil.sportReglages, niveauMuscu: "habitue" } });
    expect(apres(oui)).toBeNull();
    const non = niveauPlusTard(d.profil, n, lundi);
    expect(non).toEqual({ ...d.profil, sportReglages: { ...d.profil.sportReglages, propositionVue: { course: "2026-01-01", muscu: lundi } } });
    expect(apres(non)).toBeNull();
  });
  it("séance test : pas redemandée si elle date du jour où les références ont changé", () => {
    const test: Seance = { id: "t", date: "2026-12-10", statut: "fait", type: "test", resultats: { charges: {} } };
    const avec = (referencesDate: string): DonneesSport => ({ profil: { ...profil, sportReglages: { ...reglages, referencesDate } }, seances: [test], tournois: [], plansSport: {} });
    expect(besoinTest(avec("2026-12-10"), 3)).toBeNull();
    expect(besoinTest(avec("2026-12-11"), 3)).toMatchObject({ variante: "complet", footing: true });
  });
  it("une douleur retire les exercices pendant 5 jours, puis ils reviennent", () => {
    const seances: Seance[] = [{ id: "d", date: "2026-12-26", statut: "fait", type: "footing", douleur: { zone: "genou" } }];
    expect(exerciceDouloureux(seances, "squat-barre", "2026-12-31")).toBe(true);
    expect(exerciceDouloureux(seances, "squat-barre", "2027-01-01")).toBe(false);
    expect(exerciceDouloureux(seances, "developpe-couche", "2026-12-31")).toBe(false);
  });
});
