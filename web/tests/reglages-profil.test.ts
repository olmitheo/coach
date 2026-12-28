import { describe, expect, it } from "vitest";
import { ajouterJours } from "@/lib/calculs/dates";
import { brouillonNeuf, lireEtape, type Brouillon } from "@/lib/calculs/questions";
import { apresRecommencer } from "@/lib/calculs/recommencer";
import { avecNotes, finirPausePassee, reponsesSurProfil } from "@/lib/calculs/reglages-profil";
import { formeProfil } from "@/lib/formes/profil";
import { phraseCompris } from "@/lib/menus/exclusions";
import { lireRefus } from "@/lib/menus/refus";
import type { Profil } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De, inventerMoment, inventerProfil } from "./profils-inventes";

const ancien = new AncienMoteur();
const PROFIL: Profil = { sexe: "femme", age: 40, taille: 170, poids: 80, objectif: "perte", rythme: "normal", poidsVise: 70, travail: "assis", sport: "0", jours: ["lun"] };

describe("recommencer l'installation", () => {
  it("800 comptes inventés : garde la même chose que l'ancienne appli", () => {
    const de = new De(71);
    for (let i = 0; i < 800; i += 1) {
      const m = inventerMoment(de);
      const peut = <T>(v: T) => (de.chance(0.5) ? v : undefined);
      const notes = peut({ allergies: de.parmi(["", "arachide"]), refus: de.parmi(["", "thon"]) });
      const plus = { coachNotes: notes, notifications: peut({ actif: true }), whoopHistorique: peut(true), coachSilencieux: peut(true) };
      const donnees = JSON.parse(JSON.stringify({
        profil: de.chance(0.8) ? { ...inventerProfil(de, m.jour), ...plus } : null,
        theme: "nuit", recents: [{ alimentId: "riz" }], poidsUnites: { a: 12 },
        tournois: [-10, -1, 0, 1, 30].filter(() => de.chance(0.6)).map((n) => ajouterJours(m.jour, n)),
        creatine: de.chance(0.5) ? { suivie: true, jours: [m.jour] } : null,
        depart: peut({ date: "2025-01-01", garde: { coachSilencieux: true, coachNotes: { allergies: "lait" } } }) ?? null,
        flamme: { serie: 3 }, bilanVu: "2025-01-01", menus: { mode: "mixte" },
      })) as Record<string, unknown>;
      const vieux = ancien.calculer(donnees, m, "etatApresRecommencer(etat)") as Record<string, Record<string, unknown> | null>;
      // La créatine : ses jours ont leur propre table
      if (donnees.creatine) donnees.creatine = { suivie: true };
      const copie = structuredClone(donnees);
      const neuf = apresRecommencer(donnees, m.jour, vieux.depart!.quand as string);
      expect(donnees, "les données reçues ne changent pas").toEqual(copie);
      const attendu = Object.fromEntries(["theme", "recents", "poidsUnites", "tournois", "depart"].map((c) => [c, vieux[c]]));
      if (vieux.creatine) attendu.creatine = { suivie: vieux.creatine.suivie as boolean };
      memeResultat(`compte ${i}`, JSON.parse(JSON.stringify(attendu)), neuf);
      expect(vieux.profil).toBeNull();
    }
  });
  it("un compte vide ou abîmé ne bloque pas", () => {
    expect(apresRecommencer({}, "2026-12-28", "q")).toEqual({ tournois: [], depart: { date: "2026-12-28", quand: "q", garde: {} } });
    expect(apresRecommencer({ profil: { coachNotes: "x" }, tournois: "x", depart: 3 }, "2026-12-28", "q").depart).toEqual({ date: "2026-12-28", quand: "q", garde: {} });
  });
});

describe("les réglages sur un profil relu", () => {
  it("une réponse modifiée ici garde l'allergie et la pause notées ailleurs", () => {
    const b = lireEtape("poids", PROFIL as Brouillon, { poidsVise: "72", rythme: "rapide" }, "2026-12-28").brouillon as Brouillon & Profil;
    const ailleurs: Profil = { ...PROFIL, coachNotes: { allergies: "arachide" }, pause: { debut: "2026-12-28", fin: null, motif: "maladie" }, depenseAjustee: { kcal: 2200, date: "2026-12-20" } };
    expect(reponsesSurProfil(b, ailleurs)).toEqual({ ...ailleurs, poidsVise: 72, rythme: "rapide" });
    expect(reponsesSurProfil({ ...b, depenseBracelet: 2500 }, ailleurs).depenseAjustee).toBeUndefined();
  });
  it("sans autre appareil, rien ne change par rapport aux réponses", () => {
    const de = new De(72);
    for (let i = 0; i < 300; i += 1) {
      const p = inventerProfil(de, "2026-12-28");
      const b = lireEtape("activite", { ...brouillonNeuf(), ...p }, { travail: "assis", pratique: de.parmi(["oui", "non"]), sportNom: "Tennis", sport: "1-2", depenseBracelet: de.parmi(["", "2500"]) }, "2026-12-28").brouillon as Brouillon & Profil;
      memeResultat(String(i), b, reponsesSurProfil(b, p));
    }
  });
  it("une pause finie devient une reprise, une pause en cours ne bouge pas", () => {
    const p = { ...PROFIL, pause: { debut: "2026-12-10", fin: "2026-12-20", motif: "vacances" } };
    expect(finirPausePassee(p, "2026-12-20")).toBe(p);
    expect(finirPausePassee(p, "2026-12-21")).toMatchObject({ pause: undefined, reprise: { debut: "2026-12-21", fin: "2026-12-27" } });
    expect(finirPausePassee(PROFIL, "2026-12-21")).toBe(PROFIL);
  });
  it("allergies et refus : écrits sans espaces autour, acceptés par la base", () => {
    const p = avecNotes(PROFIL, { allergies: " arachide ", refus: "" });
    expect(p.coachNotes).toEqual({ allergies: "arachide", refus: "" });
    expect(formeProfil.safeParse(p).success).toBe(true);
    expect(avecNotes(p, { refus: "thon" }).coachNotes, "un refus ne touche pas aux allergies").toEqual({ allergies: "arachide", refus: "thon" });
  });
  it("dit ce qui est retiré", () => {
    const noms = { c13015: "Framboise", c13028: "Myrtille" };
    const lu = (refus: string) => phraseCompris(refus, lireRefus(refus), noms);
    expect(lu("fruits rouges")).toBe("Retiré de tes menus : Framboise, Myrtille.");
    expect(lu("champignons")).toBe("Rien à retirer : aucune recette n’en contient.");
    expect(lu("zorglub"), "un mot inconnu n'est jamais dit sans danger").toBe("");
    expect(lu("aucun")).toBe("");
    expect(lu("")).toBe("");
  });
});
