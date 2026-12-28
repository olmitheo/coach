import { expect, it } from "vitest";
import { calculerPlan } from "@/lib/calculs/calories";
import { detailCalcul, phraseOrigine } from "@/lib/calculs/detail";
import { origineDepense } from "@/lib/calculs/installation";
import { AncienMoteur, memeResultat } from "./ancien-moteur";
import { De, inventerMoment, inventerProfil } from "./profils-inventes";

const ancien = new AncienMoteur();
const propre = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

it("le calcul expliqué : mêmes textes que l'ancienne appli, pour 1 500 personnes inventées", () => {
  const de = new De(61);
  const sources = new Set<string>();
  for (let i = 0; i < 1500; i += 1) {
    const moment = inventerMoment(de);
    const profil = inventerProfil(de, moment.jour);
    const poids = de.decimal(45, 140);
    const plan = calculerPlan(profil, poids, moment.jour);
    sources.add(plan.source);
    const nouveau = detailCalcul(profil, plan, moment.jour)
      .map((l) => (l.genre === "etape" ? `${l.titre} ${l.calcul}${l.resultat ? ` = ${l.resultat}` : ""}` : l.texte)).join(" ");
    const html = ancien.calculer({ profil }, moment, "htmlDetailCalcul(etat.profil, calculerPlan(etat.profil, args))", poids) as string;
    memeResultat(`${i} : ${plan.source}`, propre(html), propre(nouveau));
  }
  expect([...sources].sort()).toEqual(["ajustement", "bracelet", "formule", "whoop"]);
});

it("l'origine de la dépense, en une phrase", () => {
  const profil = { sexe: "femme", age: 40, taille: 170, poids: 80, objectif: "maintien", rythme: "normal", travail: "assis", sport: "0" } as const;
  const phrase = (plus: object) => phraseOrigine(origineDepense({ ...profil, ...plus }, 80, "2026-12-28")).replace(/\s/g, " ");
  expect(phrase({})).toBe("Estimée avec ton poids, ta taille, ton âge, ton travail et ton sport.");
  expect(phrase({ depenseBracelet: 2500 })).toBe("La moyenne que tu as indiquée. La formule donnerait 1 802 kcal.");
  expect(phrase({ depenseWhoop: { kcal: 2300, jours: 9, depuis: "2026-12-01", derniere: "2026-12-27" } })).toBe("La moyenne de tes 9 dernières journées complètes, jusqu’au 27 déc. La formule donnerait 1 802 kcal.");
  expect(phrase({ depenseAjustee: { kcal: 2200, date: "2026-12-20" } })).toBe("Calculée avec tes repas notés et ton poids, acceptée le 20 déc. La formule donnerait 1 802 kcal.");
});
