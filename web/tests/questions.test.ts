import { describe, expect, it } from "vitest";
import { JOURS, LISTE_SPORTS, OBJECTIFS } from "@/lib/calculs/reglages";
import { brouillonNeuf, etapesInstallation, finirInstallation, lireEtape, profilCalculable, type Brouillon, type Etape, type Reponses } from "@/lib/calculs/questions";
import { formeProfil } from "@/lib/formes/profil";
import { TYPES_PREF } from "@/lib/sport/preferences";
import type { Profil } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De, inventerMoment, inventerProfil } from "./profils-inventes";

const ancien = new AncienMoteur();
// L'ancien code lit un vrai formulaire : on lui donne les mêmes réponses sous cette forme
const LIRE_ANCIEN = `(() => {
  globalThis.FormData = class { constructor(f) { this.f = f.r; }
    getAll(c) { return [this.f[c] ?? []].flat(); } get(c) { return this.getAll(c)[0] ?? null; } };
  installation = { etape: args.etape, brouillon: args.brouillon, nouveau: true };
  const form = { r: args.r, querySelector: (s) => { const v = args.r[s.match(/name="([^"]+)"/)[1]]; return v ? { value: v } : null; } };
  const erreurs = lireEtape(form);
  return { erreurs, brouillon: installation.brouillon };
})()`;
const FINIR_ANCIEN = `(() => {
  globalThis.scrollTo = () => {}; reorganiser = () => {};
  installation = { etape: 'recap', brouillon: args.brouillon, nouveau: !etat.profil };
  terminerInstallation();
  return { profil: etat.profil, pesees: etat.pesees, flamme: etat.flamme };
})()`;

/** Des réponses souvent justes, parfois absentes ou absurdes */
function inventerReponses(de: De, etape: Etape, jour: string): Reponses {
  const nombre = (min: number, max: number) => de.chance(0.1) ? de.parmi(["", "abc", "-5", "0", "9999", " 87,55 ", "1e3"]) : String(de.decimal(min, max)).replace(".", de.parmi([".", ","]));
  const peut = <T>(v: T): T | undefined => (de.chance(0.08) ? undefined : v);
  const sport = () => de.parmi(["", "Autre", "Autre", ...LISTE_SPORTS]);
  switch (etape) {
    case "objectif": return { objectif: peut(de.parmi(Object.keys(OBJECTIFS))) };
    case "epreuve": return { epreuveSport: sport(), epreuveAutre: de.parmi(["", " Aviron "]), but: de.parmi(["", " Finir ", "Finir"]), distance: nombre(1, 100), dateEpreuve: de.parmi(["", jour, "2020-01-01", "2035-06-01"]), temps: de.parmi(["", "1 h 50 "]) };
    case "profil": return { sexe: peut(de.parmi(["homme", "femme"])), age: nombre(14, 90), taille: nombre(118, 232), poids: nombre(34, 200) };
    case "activite": return { travail: peut(de.parmi(["assis", "debout", "physique"])), pratique: peut(de.parmi(["oui", "oui", "non"])), sportNom: sport(), sportAutre: de.parmi(["", " Aviron"]), intensite: peut(de.parmi(["legere", "moderee", "intense"])), sport: peut(de.parmi(["1-2", "3-4", "5+"])), depenseBracelet: de.parmi(["", "", "2 400", "2400,6", "900", "abc"]) };
    case "poids": return { poidsVise: nombre(34, 200), rythme: peut(de.parmi(["tranquille", "normal", "rapide"])) };
    case "seances": return { jours: JOURS.filter(() => de.chance(0.5)).map((j) => j.id) };
    case "preferences": return Object.fromEntries(Object.keys(TYPES_PREF).map((c) => [`pref-${c}`, peut(de.parmi(["aime", "ok", "pasTrop"]))]));
    default: return {};
  }
}

describe("les questions de l'installation", () => {
  it("600 personnes inventées : mêmes étapes, mêmes erreurs et même profil que l'ancienne appli", () => {
    const de = new De(51);
    let finis = 0;
    for (let i = 0; i < 600; i += 1) {
      const moment = inventerMoment(de);
      const avant = de.chance(0.5) ? inventerProfil(de, moment.jour) : null;
      if (avant) delete avant.depenseWhoop;
      const pesees = avant || de.chance(0.1) ? [{ date: moment.jour, kg: de.decimal(50, 120) }] : [];
      let b: Brouillon = avant ? structuredClone(avant) : brouillonNeuf({ coachNotes: { refus: "thon" } });
      for (const etape of ["objectif", "epreuve", "profil", "activite", "poids", "seances", "preferences"] as const) {
        if (!etapesInstallation(b).includes(etape)) continue;
        memeResultat(`${i} : étapes`, ancien.calculer({}, moment, "etapesInstallation(args)", b), etapesInstallation(b));
        const r = inventerReponses(de, etape, moment.jour);
        const recu = structuredClone(b);
        const nouveau = lireEtape(etape, b, r, moment.jour);
        memeResultat(`${i} : ${etape}`, ancien.calculer({}, moment, LIRE_ANCIEN, { etape, brouillon: b, r }), nouveau);
        expect(b, "le brouillon reçu ne change pas").toEqual(recu);
        b = nouveau.brouillon;
      }
      if (!profilCalculable(b)) continue;
      finis += 1;
      const flamme = de.chance(0.5) ? { serie: 3, record: 5, jokers: 1, dernier: "2025-12-30", message: null } : null;
      const fin = finirInstallation(b, { profil: avant, pesees, flamme, whoop: [] }, moment.jour);
      memeResultat(`${i} : fin`, ancien.calculer({ profil: avant, pesees, flamme }, moment, FINIR_ANCIEN, { brouillon: b }),
        { profil: fin.profil, pesees: fin.pesee ? [...pesees, fin.pesee] : pesees, flamme: fin.flamme });
    }
    expect(finis).toBeGreaterThan(200);
  });

  it("un parcours sans erreur donne toujours un profil que la base accepte", () => {
    const de = new De(52);
    let acceptes = 0;
    for (let i = 0; i < 3000; i += 1) {
      let b = brouillonNeuf();
      let erreurs = 0;
      for (const etape of ["objectif", "epreuve", "profil", "activite", "poids", "seances", "preferences"] as const) {
        if (!etapesInstallation(b).includes(etape)) continue;
        const lu = lireEtape(etape, b, inventerReponses(de, etape, "2026-12-28"), "2026-12-28");
        b = lu.brouillon;
        erreurs += lu.erreurs.length;
      }
      if (erreurs) continue;
      acceptes += 1;
      expect(profilCalculable(b)).toBe(true);
      const { profil } = finirInstallation(b as Brouillon & Profil, { profil: null, pesees: [], flamme: null, whoop: [] }, "2026-12-28");
      expect(formeProfil.safeParse(profil).error?.issues ?? []).toEqual([]);
    }
    expect(acceptes).toBeGreaterThan(100);
  });
});
