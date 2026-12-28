import { ajouterJours } from "@/lib/calculs/dates";
import { REPAS } from "@/lib/calculs/repas";
import type { DonneesMenus } from "@/lib/types";

const ECARTS_MINIMUM = 3; // au moins 3 fois en 14 jours, et dans la plupart des cas

export type PropositionMenu = { a: string; f: number; ancien: number; fois: number; total: number; pourcent: number; plus: boolean };

/** Le bilan du dimanche : les quantités mangées qui diffèrent souvent du menu */
export function propositionsMenus(d: DonneesMenus, fin: string): PropositionMenu[] {
  if (d.menus.mode === "sans") return [];
  const { ajust } = d.menus;
  const rapports: Record<string, number[]> = {};
  for (let i = 0; i < 14; i += 1) {
    const jour = ajouterJours(fin, -i);
    REPAS.forEach((r) => (d.journal[jour]?.[r.id] || []).forEach((l) => {
      if (!l.prevu || l.prevu <= 0 || l.mange === null || l.mange === undefined || !l.id?.startsWith("m-")) return;
      if (ajust[l.alimentId] && jour <= ajust[l.alimentId].date) return; // déjà vu à un bilan précédent
      (rapports[l.alimentId] || (rapports[l.alimentId] = [])).push(l.mange / l.prevu);
    }));
  }
  return Object.entries(rapports).flatMap(([a, liste]) => {
    const plus = liste.filter((x) => x >= 1.15).length;
    const moins = liste.filter((x) => x <= 0.85).length;
    const fois = Math.max(plus, moins);
    if (fois < ECARTS_MINIMUM || fois / liste.length < 0.6) return [];
    const milieu = liste.slice().sort((x, y) => x - y)[Math.floor(liste.length / 2)];
    const ancien = ajust[a]?.f || 1;
    const f = Math.max(0.5, Math.min(1.8, ancien * milieu));
    return Math.abs(f - ancien) < 0.05 ? [] : [{ a, f, ancien, fois, total: liste.length, pourcent: Math.round(Math.abs(milieu - 1) * 100), plus: plus > moins }];
  }).sort((x, y) => y.fois - x.fois).slice(0, 3);
}
