import { describe, expect, it } from "vitest";
import { compteARebours } from "@/lib/calculs/rebours";
import { bilanSemaine, messageCoach, phraseAjustement } from "@/lib/calculs/bilan";
import { ajouterJours, lundiDe } from "@/lib/calculs/dates";
import { parcoursActif } from "@/lib/calculs/etapes";
import { phraseKcal, phrasePoids } from "@/lib/calculs/textes-bilan";
import { majFlamme } from "@/lib/calculs/flamme";
import { calculerLiens } from "@/lib/calculs/liens";
import { liensARefaire } from "@/lib/calculs/liens-a-refaire";
import { chiffresPalier, commencerMaintien, commencerPause, majParcours, MOTIFS_PAUSE, nouvellePhase, objectifAtteintEnCours, reprendreMaintenant, resterACePoids, semaineDePhase, type Suite } from "@/lib/calculs/parcours";
import { activiteLegereWhoop, typeDepuisWhoop } from "@/lib/sport/reconnaitre-whoop";
import type { Flamme, Parcours, Profil } from "@/lib/types";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De, inventerFlamme, inventerMoisWhoop, inventerPersonne } from "./profils-inventes";

const NOMBRE = 2000;
const ancien = new AncienMoteur();
const MOMENT = { jour: "2026-12-28", heure: 9 };

// L'ancien code refait la semaine de sport au passage : on note seulement avec quel profil il le demande
const NOTER = "(() => { __refaits = []; reorganiserTout = () => { __refaits.push(JSON.parse(JSON.stringify(etat.profil))); }; return 0; })()";

describe("parcours, bilan et flamme : mêmes résultats que l'ancienne appli", () => {
  it("motifs de pause", () => memeResultat("motifs", ancien.calculer({}, MOMENT, "MOTIFS_PAUSE"), MOTIFS_PAUSE));

  it(`le parcours avance pareil sur ${NOMBRE} personnes inventées`, () => {
    ancien.calculer({}, MOMENT, `(globalThis.__refaits = [], ${NOTER})`);
    const vus = { phase: 0, palier: 0, objectif: 0, pause: 0, proposition: 0, cree: 0 };
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      const auj = moment.jour;
      // Une fois sur trois, une pesée du jour tout près d'un palier
      const paliers = d.profil.parcours?.paliers;
      if (paliers && graine % 3 === 0) d.pesees = [{ date: auj, kg: Math.round((paliers[graine % paliers.length] + ((graine % 5) - 3) / 10) * 10) / 10 }];
      const avant = JSON.stringify(d);
      const suite = majParcours(d, auj);
      const p = suite.profil;
      memeResultat(`parcours ${graine}`, ancien.calculer(d, moment, `(__refaits = [], (() => { const change = majParcours(); const p = etat.profil;
        return [change, p, __refaits, __evenements, compteARebours(), objectifAtteintEnCours(), parcoursActif() ? chiffresPalier() : null]; })())`),
      [suite.change, p, suite.reorganisations, suite.evenements, compteARebours({ ...d, profil: p }, auj), objectifAtteintEnCours(p, d.pesees, auj),
        parcoursActif(p) ? chiffresPalier(p, d.pesees, auj) : null]);
      expect(JSON.stringify(d), "les données reçues ne changent pas").toBe(avant);

      if (p.parcours && p.parcours.phase.numero > (d.profil.parcours?.phase.numero ?? 99)) vus.phase += 1;
      if (suite.evenements.some((e) => e.cle.startsWith("palier"))) vus.palier += 1;
      if (suite.evenements.some((e) => e.cle.startsWith("objectif"))) vus.objectif += 1;
      if (d.profil.pause && !p.pause) vus.pause += 1;
      if (p.parcours?.proposition && !d.profil.parcours?.proposition) vus.proposition += 1;
      if (p.parcours && !d.profil.parcours) vus.cree += 1;
    }
    for (const [cas, combien] of Object.entries(vus)) expect(combien, cas).toBeGreaterThan(10);
  });

  it("les choix : pause, reprise, maintien, nouvelle phase, rester à ce poids", () => {
    ancien.calculer({}, MOMENT, `(globalThis.__refaits = [], ${NOTER})`);
    const comparer = (nom: string, graine: number, code: string, calcul: (p: Profil, auj: string) => Suite, seulementActif = false) => {
      const { donnees: d, moment } = inventerPersonne(graine);
      if (seulementActif && !d.profil.parcours) return;
      const s = calcul(d.profil, moment.jour);
      memeResultat(`${nom} ${graine}`, ancien.calculer(d, moment, `(__refaits = [], (() => { const p = etat.profil, pc = p.parcours; ${code}; return [etat.profil, __refaits]; })())`), [s.profil, s.reorganisations]);
    };
    for (let g = 1; g <= 600; g += 1) {
      const { pesees } = inventerPersonne(g).donnees;
      type Avec = Profil & { parcours: Parcours };
      comparer("pause", g, "commencerPause('maladie', null)", (p, auj) => commencerPause(p, "maladie", null, auj));
      comparer("pause datée", g, "commencerPause('vacances', ajouterJours(cleDuJour(), 5))", (p, auj) => commencerPause(p, "vacances", ajouterJours(auj, 5), auj));
      comparer("reprendre", g, "reprendreMaintenant()", (p, auj) => reprendreMaintenant(p, auj));
      comparer("nouvelle phase", g, "nouvellePhase(cleDuJour())", (p, auj) => nouvellePhase(p as Avec, pesees, auj, auj), true);
      // Ces deux choix étaient écrits dans les boutons de l'ancien écran : leur code est recopié ici
      comparer("maintien", g, "pc.maintien = { debut: cleDuJour(), fin: ajouterJours(cleDuJour(), 13), semaines: 2 }; pc.proposition = null; reorganiserTout()", (p, auj) => commencerMaintien(p as Avec, 2, auj), true);
      comparer("rester", g, "const atteint = objectifAtteintEnCours(); if (pc && pc.atteint) pc.atteint.choix = 'maintien'; if (atteint) p.objectifAtteint = { ...atteint, ancien: p.poidsVise }; p.objectif = 'maintien'; reorganiserTout()", (p, auj) => resterACePoids(p, pesees, auj));
    }
  });

  it(`bilan de la semaine sur ${NOMBRE} personnes inventées`, () => {
    const messages = new Set<string>();
    for (let graine = 1; graine <= NOMBRE; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      const lundi = lundiDe(moment.jour);
      for (const l of [lundi, ajouterJours(lundi, -7)]) {
        const b = bilanSemaine(d, l, moment.jour);
        const message = messageCoach(b, d.profil.objectif);
        memeResultat(`bilan ${graine}`, ancien.calculer(d, moment, "(() => { const b = bilanSemaine(args); return [b, phraseAjustement(b), messageCoach(b)]; })()", l), [b, phraseAjustement(b), message]);
        messages.add(message);
      }
    }
    expect(messages.size).toBe(9); // tous les messages possibles sont sortis au moins une fois
  });

  it("la page du bilan dit les mêmes phrases que l'ancienne", () => {
    const vues = new Set<string>();
    for (let graine = 1; graine <= 600; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      for (const decalage of [0, -1, -2]) {
        const b = bilanSemaine(d, ajouterJours(lundiDe(moment.jour), 7 * decalage), moment.jour);
        const html = ancien.calculer(d, moment, "(() => { decalageBilan = args; return ecranBilan.html(); })()", decalage) as string;
        const paragraphes = [...html.matchAll(/<p class="discret">([\s\S]*?)<\/p>/g)].map((m) => m[1]);
        const phrases = [phrasePoids(b), "On compte les jours finis, avec au moins 2 repas notés.", phraseKcal(b)].filter((x) => x !== null);
        expect(paragraphes).toEqual(phrases);
        phrases.forEach((x) => vues.add(x.replace(/[\d\s.,]+/g, " ")));
      }
    }
    expect(vues.size).toBeGreaterThanOrEqual(9); // chaque tournure est sortie
  });

  it("flamme et jokers", () => {
    for (let graine = 1; graine <= 1000; graine += 1) {
      const { moment } = inventerPersonne(graine);
      const f = inventerFlamme(new De(graine), moment.jour);
      const avant = JSON.stringify(f);
      const n = majFlamme(f, moment.jour);
      memeResultat(`flamme ${graine}`, ancien.calculer({ profil: {}, flamme: f }, moment, "[majFlamme(), etat.flamme]"), [n !== f, n]);
      expect(JSON.stringify(f)).toBe(avant);
    }
  });
});

describe("« Ce qu'on remarque » : mêmes liens que l'ancienne appli", () => {
  it("300 historiques Whoop inventés", () => {
    const noms = new Set<string>();
    let tropDeLiens = 0;
    for (let graine = 1; graine <= 300; graine += 1) {
      const { donnees: d, moment, whoop } = inventerMoisWhoop(graine);
      const r = calculerLiens(d, whoop, moment.jour, process.env.TZ ?? "UTC");
      memeResultat(`liens ${graine}`, ancien.calculer(d, moment, "calculerLiens(args)", whoop), r);
      if (r.details.filter((x) => x.retenu).length > 5) tropDeLiens += 1;
      r.details.filter((x) => x.retenu).forEach((x) => noms.add(x.nom));
    }
    expect(tropDeLiens, "plus de 5 liens trouvés, 5 affichés").toBeGreaterThan(0);
    expect(noms.size, [...noms].join(", ")).toBe(9); // chaque phrase possible est sortie au moins une fois
  });
  it("sports reconnus", () => {
    const sports = ["padel", "Paddle Tennis", "tennis", "table_tennis", "walking", "dog-walking", "track & field", "race_walking", "spin", "rowing", "powerlifting", "hot yoga", "activity", "", null, "massage-therapy", "yard_work", "swimming", "sleep"];
    memeResultat("sports", ancien.calculer({}, MOMENT, "args.map((s) => [typeDepuisWhoop(s), activiteLegereWhoop(s)])", sports), sports.map((s) => [typeDepuisWhoop(s), activiteLegereWhoop(s)]));
  });
  it("refait le dimanche, après 7 jours ou quand l'historique arrive", () => {
    const dimanche = "2026-12-27", lundi = "2026-12-28";
    expect(liensARefaire(null, null, lundi)).toBe(true);
    expect(liensARefaire({ date: dimanche }, null, lundi)).toBe(false);
    expect(liensARefaire({ date: dimanche }, null, dimanche)).toBe(false);
    expect(liensARefaire({ date: "2026-12-26" }, null, dimanche)).toBe(true);
    expect(liensARefaire({ date: "2026-12-21" }, null, lundi)).toBe(true);
    expect(liensARefaire({ date: dimanche, historique: null }, dimanche, lundi)).toBe(true);
  });
});

describe("cas limites", () => {
  const base: Profil = { sexe: "femme", age: 40, taille: 170, poids: 80, objectif: "perte", rythme: "normal", poidsVise: 70, travail: "assis", sport: "1-2" };
  it("un palier demande le poids moyen, pas une seule pesée basse", () => {
    const { profil } = majParcours({ profil: base, pesees: [] }, "2026-10-01");
    const palier = profil.parcours?.paliers[0] ?? 0;
    const pesees = [{ date: "2026-10-05", kg: 80 }, { date: "2026-10-06", kg: palier - 1 }];
    expect(majParcours({ profil, pesees }, "2026-10-06").evenements).toEqual([]);
    expect(majParcours({ profil, pesees: pesees.slice(1) }, "2026-10-06").evenements).toHaveLength(1);
  });
  it("une pause prolonge la phase d'autant, puis une semaine de reprise", () => {
    let p = majParcours({ profil: base, pesees: [] }, "2026-10-01").profil;
    p = commencerPause(p, "vacances", "2026-10-14", "2026-10-05").profil;
    const apres = majParcours({ profil: p, pesees: [] }, "2026-10-15").profil;
    expect(apres.parcours?.phase.prolongation).toBe(10);
    expect(apres.reprise).toEqual({ debut: "2026-10-15", fin: "2026-10-21" });
    expect(semaineDePhase(apres.parcours as Parcours, "2026-10-15")).toBe(3);
  });
  it("un joker protège un jour manqué, sinon la flamme repart à 1 et le record reste", () => {
    const f: Flamme = { serie: 9, record: 12, jokers: 1, dernier: "2026-12-30", message: null };
    expect(majFlamme(f, "2027-01-01")).toMatchObject({ serie: 10, jokers: 0, record: 12 });
    expect(majFlamme({ ...f, jokers: 0 }, "2027-01-01")).toMatchObject({ serie: 1, record: 12 });
  });
});
