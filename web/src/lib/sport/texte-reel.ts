import { fmt } from "@/lib/calculs/nombres";
import type { Seance, SeancePrevue } from "@/lib/types";
import { allureDe, texteAllure, TYPES_REELS } from "./bases";
import { ZONES_DOULEUR } from "./douleurs";
import { EXERCICES } from "./exercices";
import { nomSportWhoop } from "./whoop";

const ZONES = { haut: "haut du corps", bas: "bas du corps", complet: "tout le corps" };
const kilos = (kg: number) => fmt(kg, kg % 1 ? 1 : 0);

/** « Autre chose : Footing · 45 min · 8,1 km · 5:33 / km » */
export function texteReel(s: Seance): string {
  if (s.statut === "pas-faite") return "Pas faite";
  const w = s.source === "whoop" ? s.whoop : undefined;
  const nom = s.statut === "fait" ? "Fait comme prévu" : w && s.type !== "fractionne" ? nomSportWhoop(w.sport) : TYPES_REELS[s.type]?.nom ?? "Séance";
  const allure = s.allure || allureDe(s.duree, s.distance);
  const test = s.resultats?.distance;
  const morceaux = [
    s.type === "muscu" && s.zone && s.statut !== "fait" && ZONES[s.zone],
    s.duree && `${s.duree} min`,
    s.distance && `${kilos(s.distance)} km`,
    allure && TYPES_REELS[s.type]?.course && texteAllure(allure),
    test && `test : ${fmt(test, 2)} km en 20 min (${texteAllure(allureDe(20, test))})`,
    s.whoop?.kcal && `${fmt(s.whoop.kcal)} kcal`,
    s.whoop?.fcMoy && `FC moy. ${s.whoop.fcMoy}`,
  ].filter(Boolean);
  const debut = s.source === "whoop"
    ? { autre: "Autre chose (Whoop) : ", ajoutee: "En plus (Whoop) : ", fait: "Whoop : " }[s.statut]
    : { autre: "Autre chose : ", ajoutee: "Ajoutée : ", fait: "" }[s.statut];
  return `${debut}${nom}${morceaux.length ? ` · ${morceaux.join(" · ")}` : ""}`;
}

/** « 3 séries cochées », « 1 tour coché » */
export function texteCochees(nb: number, tours: boolean): string {
  const s = nb > 1 ? "s" : "";
  return tours ? `${nb} tour${s} coché${s}` : `${nb} série${s} cochée${s}`;
}

/** Tout ce qui a été noté, ligne par ligne */
export function detailsReel(s: Seance, prevu: SeancePrevue | undefined): string[] {
  const { charges = {}, reps = {}, chargesApprentissage = {} } = s.resultats ?? {};
  const nom = (id: string) => EXERCICES[id]?.nom ?? id;
  return [
    s.series ? texteCochees(Object.values(s.series).flat().filter((x) => x.fait).length, prevu?.mode === "poids") : "",
    s.repsTenues === undefined || s.repsTenues === null ? "" : s.repsTenues ? "Toutes les répétitions tenues" : "Pas toutes les répétitions tenues",
    ...Object.entries(s.charges ?? {}).map(([id, c]) => `${nom(id)} : ${kilos(c.kg)} kg × ${c.reps}`),
    ...Object.entries({ ...charges, ...chargesApprentissage }).map(([id, kg]) => `${nom(id)} : ${kilos(kg)} kg`),
    ...Object.entries(reps).map(([id, n]) => `${nom(id)} : ${n} ${EXERCICES[id]?.cat === "gainage" ? "s" : "rép."}`),
    s.douleur ? `Douleur : ${(ZONES_DOULEUR[s.douleur.zone]?.nom ?? "").toLowerCase()}${s.douleur.levee ? " (passée)" : ""}` : "",
  ].filter(Boolean);
}

export const conseilDouleur = (zone: string) => `Douleur ${ZONES_DOULEUR[zone]?.texte ? `${ZONES_DOULEUR[zone]?.texte} ` : ""}notée`;
