import { ajouterJours } from "@/lib/calculs/dates";
import { numeroPhase } from "@/lib/calculs/etapes";
import type { DonneesSport } from "@/lib/types";

/** Un texte court qui change dès que le texte reçu change */
function resumer(texte: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < texte.length; i += 1) {
    a = Math.imul(a ^ texte.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ texte.charCodeAt(i), 1597334677);
  }
  return [a, b].map((n) => (n >>> 0).toString(36)).join("-");
}
/** Le même texte quel que soit l'ordre des champs : la base et le téléphone ne les rangent pas pareil */
export const enTexte = (x: unknown) =>
  JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/**
 * Ce qui a servi à construire cette semaine : réglages, pause, phase, tournois, séances notées cette semaine et celle d'avant.
 * Si l'empreinte gardée avec la semaine est différente, il faut la refaire, d'où que vienne le changement (cet appareil ou un autre).
 */
export function empreinteSemaine({ profil: p, seances, tournois, referencesSaisies = [] }: DonneesSport, lundi: string): string {
  const [debut, fin] = [ajouterJours(lundi, -7), ajouterJours(lundi, 6)];
  const dedans = (date: string) => date >= debut && date <= fin;
  // Sans « references » ni « propositionVue » : une charge apprise en séance ne déplace pas la semaine
  const { seances: nombre, lieux, niveauMuscu, niveauCourse, exclus, debut: depart, referencesDate } = p.sportReglages ?? {};
  return resumer(enTexte([
    [nombre, lieux && [...lieux].sort(), niveauMuscu, niveauCourse, exclus && [...exclus].sort(), depart, referencesDate],
    // Une référence remplie ou vidée dans les réglages change ce que la séance test doit mesurer
    referencesSaisies,
    p.preferencesSport, p.objectif, p.pause && [p.pause.debut, p.pause.fin], p.reprise, p.parcours?.maintien, numeroPhase(p),
    Object.fromEntries(Object.entries(p.modifsSport ?? {}).filter(([date]) => dedans(date))),
    [...new Set(tournois)].filter(dedans).sort(),
    seances.filter((s) => dedans(s.date))
      .map((s) => [s.id, s.date, s.statut, s.type, s.zone, s.sorte, s.ressenti, s.douleur?.zone, s.douleur?.levee])
      .sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1)),
  ]));
}
