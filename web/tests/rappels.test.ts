import { describe, expect, it } from "vitest";
import { accepterAjustement, propositionAjustement } from "@/lib/calculs/ajustement";
import { ajouterJours } from "@/lib/calculs/dates";
import { majParcours } from "@/lib/calculs/parcours";
import { infosParcours, pourquoiAjustement, rappelFlamme, rappelsParcours } from "@/lib/calculs/textes-rappels";
import type { Flamme, MessageFlamme } from "@/lib/types";
import { AncienMoteur } from "./ancien-moteur";
import { inventerPersonne } from "./profils-inventes";

const ancien = new AncienMoteur();
const textes = (html: string, balise: RegExp) => [...html.matchAll(balise)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());

describe("les rappels de l'accueil disent la même chose que l'ancienne appli", () => {
  it("pause, objectif, paliers, phases, reprise et maintien", () => {
    const vus: Record<string, number> = {};
    for (let graine = 1; graine <= 2000; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      const auj = moment.jour;
      const paliers = d.profil.parcours?.paliers;
      if (paliers && graine % 3 === 0) d.pesees = [{ date: auj, kg: Math.round((paliers[graine % paliers.length] - 0.1) * 10) / 10 }];
      if (d.profil.parcours && graine % 7 === 0) d.profil.parcours.maintien = { debut: ajouterJours(auj, -2), fin: ajouterJours(auj, 4), semaines: 1 };
      const html = ancien.calculer(d, moment, "(majParcours(), htmlCartesParcours())") as string;
      const p = majParcours(d, auj).profil;
      const rappels = rappelsParcours(p, d.pesees, auj);
      const infos = infosParcours(p, d.pesees, auj);
      expect(textes(html, /<h2>([\s\S]*?)<\/h2>/g), `titres ${graine}`).toEqual(rappels.map((r) => r.titre));
      expect(textes(html, /<p class="texte">([\s\S]*?)<\/p>/g), `textes ${graine}`).toEqual(rappels.flatMap((r) => r.textes));
      expect(textes(html, /<div class="titre-info discret"><span>([\s\S]*?)<\/span>/g), `infos ${graine}`).toEqual(infos.map((x) => x.titre));
      for (const x of infos) expect(html).toContain(x.explication);
      for (const r of rappels) vus[r.cle] = (vus[r.cle] ?? 0) + 1;
      for (const x of infos) vus[x.nom] = (vus[x.nom] ?? 0) + 1;
    }
    expect(Object.keys(vus).sort()).toEqual(["Semaine de reprise", "Semaines de maintien", "atteint", "nouvellePhase", "palier", "pause", "phase"]);
  });

  it("la flamme : le jour même seulement", () => {
    const jour = "2026-12-30";
    const messages: MessageFlamme[] = [
      { type: "joker", jokers: 1, date: jour }, { type: "joker", jokers: 2, date: jour }, { type: "repart", ancienne: 9, date: jour }, { type: "gagne", date: jour },
    ];
    for (const message of messages) for (const record of [1, 14]) {
      const f: Flamme = { serie: 14, record, jokers: 1, dernier: jour, message };
      const html = ancien.calculer({ flamme: f }, { jour, heure: 9 }, "htmlMessageFlamme()") as string;
      expect(textes(html, /<span>([\s\S]*?)<\/span>/g)).toEqual(rappelFlamme(f, jour)?.textes);
      expect(rappelFlamme(f, "2026-12-31")).toBeNull();
    }
    expect(rappelFlamme({ serie: 1, record: 1, jokers: 0, dernier: jour, message: null }, jour)).toBeNull();
  });

  it("nouvel objectif : les mêmes chiffres, puis plus rien une fois accepté", () => {
    let proposees = 0;
    for (let graine = 1; graine <= 2000; graine += 1) {
      const { donnees: d, moment } = inventerPersonne(graine);
      const pr = propositionAjustement(d, moment.jour);
      if (!pr) continue;
      proposees += 1;
      expect(pourquoiAjustement(pr).join("\n\n")).toBe(ancien.calculer(d, moment, "texteProposition(propositionAjustement())"));
      const profil = accepterAjustement(d.profil, pr.nouvelleDepense, moment.jour);
      expect(profil).toEqual({ ...d.profil, cibleChoisie: undefined, depenseAjustee: { kcal: pr.nouvelleDepense, date: moment.jour } });
      expect(propositionAjustement({ ...d, profil, derniereProposition: moment.jour }, moment.jour)).toBeNull();
    }
    expect(proposees).toBeGreaterThan(20);
  });
});
