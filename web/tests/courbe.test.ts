import { describe, expect, it } from "vitest";
import { evolutionPoids, tracerCourbe } from "@/lib/calculs/courbe";
import { ajouterJours } from "@/lib/calculs/dates";
import { ilYA } from "@/lib/calculs/il-y-a";
import { donneesDuJour } from "@/lib/calculs/jour";
import { retourWhoop } from "@/lib/retour-whoop";
import { lirePesee } from "@/lib/calculs/pesees";
import type { LigneWhoop, Profil } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De, inventerMoment, inventerProfil } from "./profils-inventes";

const ancien = new AncienMoteur();
const nombres = (html: string, motif: RegExp) => [...html.matchAll(motif)].map((m) => m.slice(1).map(Number));

describe("la courbe du poids", () => {
  it("400 suivis inventés : mêmes points, même trait et même évolution que l'ancienne appli", () => {
    const de = new De(81);
    let vides = 0;
    for (let i = 0; i < 400; i += 1) {
      const m = inventerMoment(de);
      const profil = inventerProfil(de, m.jour);
      const jours = de.parmi([28, 91, 365]);
      const debut = ajouterJours(m.jour, -(jours - 1));
      const present = de.parmi([0, 0.05, 0.4, 0.9]);
      const pesees = Array.from({ length: 200 }, (_, n) => ({ date: ajouterJours(m.jour, -n * de.parmi([1, 1, 2])), kg: de.decimal(60, 100) }))
        .filter((p, n, l) => de.chance(present) && l.findIndex((q) => q.date === p.date) === n).reverse();
      if (!pesees.length) vides += 1;
      const html = ancien.calculer({ profil, pesees }, m, "dessinerCourbe(args[0], args[1])", [debut, m.jour]) as string;
      const t = tracerCourbe({ profil, pesees }, debut, m.jour, { largeur: 350, hauteur: 180 });
      memeResultat(`${i} : points`, nombres(html, /cx="([^"]+)" cy="([^"]+)"/g), t.points.map((p) => [p.x, p.y]));
      memeResultat(`${i} : trait`, nombres(html.match(/<path d="([^"]*)" fill="none"/)![1], /[ML]([\d.]+) ([\d.]+)/g), nombres(t.chemin, /[ML]([\d.]+) ([\d.]+)/g));
      expect(t.chemin.match(/M/g)?.length ?? 0).toBe(html.match(/<path d="([^"]*)" fill="none"/)![1].match(/M/g)?.length ?? 0);
      memeResultat(`${i} : repères`, [...html.matchAll(/<text x="0"[^>]*>([^<]+)</g)].map((x) => x[1]), t.reperes.map((r) => r.texte));
      memeResultat(`${i} : objectif`, html.match(/Objectif [^<]+/)?.[0] ?? null, t.vise?.texte ?? null);
      expect(html).toContain(t.description);
      const ecran = ancien.calculer({ profil, pesees }, m, "(boutonProfil = () => \"\", periodeSuivi = args, ecranSuivi.html())", jours) as string;
      const evolution = ecran.match(/<div class="discret">([^<]* kg depuis le [^<]*)</)?.[1] ?? "";
      expect(evolutionPoids(pesees, debut, m.jour), String(i)).toBe(evolution);
    }
    expect(vides).toBeGreaterThan(20);
  });
});

it("une pesée tapée à la main", () => {
  const lire = (kg: string, date = "2026-12-28") => lirePesee(date, kg, "2026-12-28");
  expect(lire("87,55")).toEqual({ date: "2026-12-28", kg: 87.6 });
  expect(lire("80", "2026-12-01")).toEqual({ date: "2026-12-01", kg: 80 });
  for (const kg of ["", "abc", "29,9", "301", "-80"]) expect(lire(kg)).toMatch(/entre 30 et 300/);
  for (const date of ["", "2026-12-29"]) expect(lire("80", date)).toMatch(/date passée/);
});

it("le jour : ce qui a changé est signalé, le reste ne bouge pas", () => {
  const profil: Profil = { sexe: "homme", age: 30, taille: 180, poids: 85, objectif: "maintien", rythme: "normal", travail: "assis", sport: "0" };
  const flamme = { serie: 2, record: 2, jokers: 0, dernier: "2026-12-27", message: null };
  const jour1 = donneesDuJour({ profil, pesees: [], flamme }, "2026-12-28");
  expect(jour1).toMatchObject({ profilChange: false, flammeChange: true, flamme: { serie: 3 } });
  expect(jour1.profil).toBe(profil);
  expect(donneesDuJour(jour1, "2026-12-28").flammeChange).toBe(false);
  const pause = donneesDuJour({ profil: { ...profil, pause: { debut: "2026-12-10", fin: "2026-12-20" } }, pesees: [], flamme }, "2026-12-22");
  expect(pause.profilChange).toBe(true);
  expect(pause.profil.reprise).toEqual({ debut: "2026-12-21", fin: "2026-12-27" });
});

it("le jour : la dépense mesurée par Whoop entre dans le profil, une seule fois", () => {
  const profil: Profil = { sexe: "homme", age: 30, taille: 180, poids: 85, objectif: "maintien", rythme: "normal", travail: "assis", sport: "0" };
  const whoop = Array.from({ length: 8 }, (_, i): LigneWhoop => ({ type: "cycle", whoop_id: `c${i}`, jour: `2026-12-${20 + i}`, donnees: { etat: "SCORED", kcal: 2600, fin: "2026-12-28T06:00:00Z" } }));
  const jour = donneesDuJour({ profil, pesees: [], flamme: { serie: 1, record: 1, jokers: 0, dernier: "2026-12-28", message: null }, whoop }, "2026-12-28");
  expect(jour).toMatchObject({ profilChange: true, profil: { depenseWhoop: { kcal: 2600, jours: 8, derniere: "2026-12-27" } } });
  expect(donneesDuJour(jour, "2026-12-28").profilChange, "déjà mesurée").toBe(false);
  expect(donneesDuJour({ ...jour, whoop: [] }, "2026-12-28").profilChange, "sans nouvelles données").toBe(false);
});

it("Whoop : le retour vient de l'adresse, le reste est ignoré ; « il y a »", () => {
  expect([retourWhoop("connecte"), retourWhoop("autre"), retourWhoop(["connecte"]), retourWhoop(undefined)]).toEqual(["connecte", undefined, undefined, undefined]);
  const min = 60_000;
  expect([1, 12, 90, 47 * 60, 72 * 60].map((m) => ilYA(0, m * min))).toEqual(["à l’instant", "il y a 12 min", "il y a 2 h", "il y a 47 h", "il y a 3 jours"]);
});
