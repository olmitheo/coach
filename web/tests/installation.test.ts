import { describe, expect, it } from "vitest";
import { planDuJour } from "@/lib/calculs/calories";
import { ajouterJours } from "@/lib/calculs/dates";
import { avecMesureWhoop, origineDepense } from "@/lib/calculs/installation";
import { appliquerWhoop } from "@/lib/sport/whoop";
import type { LigneWhoop, Profil } from "@/lib/types";
import { AncienMoteur } from "./ancien-moteur";

// Différence voulue avec l'ancienne appli : la mesure Whoop sert dès l'installation.
const AUJ = "2026-12-28";
const PROFIL: Profil = { sexe: "femme", age: 40, taille: 170, poids: 80, objectif: "perte", rythme: "normal", poidsVise: 70, travail: "assis", sport: "3-4", jours: [] };
/** Des journées Whoop complètes, à partir d'hier */
const journees = (n: number, kcal = 2300, depuis = 1): LigneWhoop[] => Array.from({ length: n }, (_, i) => ({
  type: "cycle", whoop_id: `c${depuis + i}`, jour: ajouterJours(AUJ, -depuis - i), donnees: { etat: "SCORED", kcal, fin: "2026-12-28T06:00:00.000Z" },
}));
const FORMULE = origineDepense(PROFIL, 80, AUJ);

describe("la dépense dès l'installation", () => {
  it("sans Whoop : la formule", () => {
    expect(avecMesureWhoop(PROFIL, [], AUJ)).toBe(PROFIL);
    expect(FORMULE).toEqual({ source: "formule", kcal: FORMULE.formule, formule: FORMULE.formule });
  });
  it("Whoop : la moyenne des 14 derniers jours, tout de suite, avec son origine", () => {
    const p = avecMesureWhoop(PROFIL, [...journees(14, 2300), ...journees(100, 4000, 15)], AUJ);
    expect(origineDepense(p, 80, AUJ)).toEqual({ source: "whoop", kcal: 2300, formule: FORMULE.formule, jours: 14, date: "2026-12-27" });
    expect(planDuJour({ profil: p, pesees: [] }, AUJ).cible).not.toBe(planDuJour({ profil: PROFIL, pesees: [] }, AUJ).cible);
    expect(PROFIL.depenseWhoop, "le brouillon reçu ne change pas").toBeUndefined();
  });
  it("7 journées complètes suffisent, 6 non", () => {
    expect(origineDepense(avecMesureWhoop(PROFIL, journees(7), AUJ), 80, AUJ)).toMatchObject({ source: "whoop", jours: 7 });
    expect(origineDepense(avecMesureWhoop(PROFIL, journees(6), AUJ), 80, AUJ).source).toBe("formule");
  });
  it("aujourd'hui, une journée pas finie ou pas notée par Whoop, et une journée trop ancienne ne comptent pas", () => {
    const six = journees(6);
    const autre = (l: Partial<LigneWhoop>, d: LigneWhoop["donnees"] = {}): LigneWhoop => ({ ...six[0], jour: "2026-12-20", ...l, donnees: { ...six[0].donnees, ...d } });
    for (const l of [autre({ jour: AUJ }), autre({}, { fin: null }), autre({}, { etat: "PENDING_SCORE" }), autre({ jour: "2026-12-13" })]) {
      expect(origineDepense(avecMesureWhoop(PROFIL, [...six, l], AUJ), 80, AUJ).source).toBe("formule");
    }
    expect(origineDepense(avecMesureWhoop(PROFIL, [...six, autre({ jour: "2026-12-14" })], AUJ), 80, AUJ).source).toBe("whoop");
  });
  it("le bracelet passe avant la formule, Whoop avant le bracelet", () => {
    const bracelet = { ...PROFIL, depenseBracelet: 2500 };
    expect(origineDepense(avecMesureWhoop(bracelet, journees(3), AUJ), 80, AUJ)).toEqual({ source: "bracelet", kcal: 2500, formule: FORMULE.formule });
    expect(origineDepense(avecMesureWhoop(bracelet, journees(10), AUJ), 80, AUJ)).toMatchObject({ source: "whoop", kcal: 2300 });
  });
  it("en modifiant le profil : un ajustement accepté depuis Whoop reste, un plus ancien laisse la place", () => {
    const avec = (date: string): Profil => ({ ...PROFIL, depenseWhoop: { kcal: 2300, jours: 14, depuis: "2026-12-01", derniere: "2026-12-27" }, depenseAjustee: { kcal: 2150, date } });
    expect(origineDepense(avecMesureWhoop(avec("2026-12-20"), journees(14), AUJ), 80, AUJ)).toEqual({ source: "ajustement", kcal: 2150, formule: FORMULE.formule, date: "2026-12-20" });
    expect(origineDepense(avecMesureWhoop(avec("2026-11-20"), journees(14), AUJ), 80, AUJ).source).toBe("whoop");
  });
  it("une vieille mesure, sans donnée depuis plus de 14 jours : la formule", () => {
    const vieux: Profil = { ...PROFIL, depenseWhoop: { kcal: 2300, jours: 14, depuis: "2026-10-01", derniere: "2026-12-13" } };
    expect(origineDepense(avecMesureWhoop(vieux, [], AUJ), 80, AUJ).source).toBe("formule");
  });

  it("« Recommencer l'installation » : l'ancienne appli repart de la formule, la nouvelle de Whoop", () => {
    const ancien = new AncienMoteur();
    const etat = { profil: { ...PROFIL, depenseWhoop: { kcal: 2300, jours: 14, depuis: "2026-10-01", maj: "2026-12-27", derniere: "2026-12-27" }, coachNotes: { refus: "thon" } } };
    // Ce que garde vraiment l'ancienne appli, puis ce que l'utilisateur retape
    const apres = ancien.calculer(etat, { jour: AUJ, heure: 9 }, "etatApresRecommencer(etat)") as { profil: null; depart: { garde: Partial<Profil> } };
    expect(apres.profil).toBeNull();
    const brouillon: Profil = { ...PROFIL, ...apres.depart.garde };
    expect(brouillon.depenseWhoop).toBeUndefined();
    expect(origineDepense(brouillon, 80, AUJ).source).toBe("formule");

    const profil = avecMesureWhoop(brouillon, journees(14), AUJ);
    expect(origineDepense(profil, 80, AUJ)).toMatchObject({ source: "whoop", kcal: 2300, jours: 14 });
    expect(profil.coachNotes).toEqual({ refus: "thon" });
    // La synchronisation suivante ne change plus rien
    const d = { profil, seances: [], tournois: [], plansSport: {}, depart: { date: AUJ } };
    expect(appliquerWhoop(d, journees(14), AUJ, () => ({ id: "x" })).profil.depenseWhoop).toEqual(profil.depenseWhoop);
  });
});
