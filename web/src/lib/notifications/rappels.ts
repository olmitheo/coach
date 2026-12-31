import { ajouterJours, jourSemaine, lundiDe } from "@/lib/calculs/dates";
import { enPause } from "@/lib/calculs/etapes";
import { fmt } from "@/lib/calculs/nombres";
import { JOURS } from "@/lib/calculs/reglages";
import type { Rappel } from "@/lib/formes/rappels";
import { seancesDuJour } from "@/lib/sport/bases";
import type { DonneesSport, JournalNote, Pesee } from "@/lib/types";
import { reglagesRappels } from "./reglages";

const JOURS_PREVUS = 7;
const HEURE_MS = 3_600_000;
const DUREE_RAPPEL = 2 * HEURE_MS; // trop tard deux heures après
const DUREE_FELICITATION = 36 * HEURE_MS;

type Compte = { d: DonneesSport; journal: JournalNote; pesees: Pesee[]; bilanVu: string | null };

/** L'instant où il est cette heure-là sur ce téléphone */
function instantLocal(jour: string, heure: string): number {
  const [a, m, j] = jour.split("-").map(Number);
  const [h, mi] = heure.split(":").map(Number);
  return new Date(a, m - 1, j, h, mi).getTime();
}

/**
 * Les rappels des 7 prochains jours, d'après ce qui n'est pas encore fait, puis les félicitations récentes.
 * d.plansSport : la semaine en cours déjà à jour. La clé d'un rappel ne change jamais : il part une seule fois.
 */
export function rappelsAPrevoir({ d, journal, pesees, bilanVu }: Compte, aujourdhui: string, maintenant: number, fuseau: string): Rappel[] {
  const { rappels: r, joursPesee } = reglagesRappels(d.profil);
  const liste: Rappel[] = [];
  const poser = (cle: string, type: Rappel["type"], debut: number, duree: number, titre: string, texte: string, lien: string) => {
    if (debut + duree <= maintenant) return;
    liste.push({ cle, type, quand: new Date(debut).toISOString(), expire: new Date(debut + duree).toISOString(), fuseau, titre: titre.slice(0, 80), texte: texte.slice(0, 300), lien });
  };
  const ajouter = (type: Exclude<Rappel["type"], "felicitation">, jour: string, titre: string, texte: string, lien: string) =>
    poser(`${type}-${jour}`, type, instantLocal(jour, r[type].heure), DUREE_RAPPEL, titre, texte, lien);

  for (let i = 0; i < JOURS_PREVUS; i += 1) {
    const jour = ajouterJours(aujourdhui, i);
    if (r.dejeuner.on && !journal[jour]?.dejeuner?.length) ajouter("dejeuner", jour, "Déjeuner", "Tu n’as pas noté ton déjeuner.", "/repas");
    if (r.diner.on && !journal[jour]?.diner?.length) ajouter("diner", jour, "Dîner", "Tu n’as pas noté ton dîner.", "/repas");
    if (r.seance.on && d.profil.sportReglages && !enPause(d.profil, jour) && !seancesDuJour(d.seances, jour).length) {
      // La semaine prochaine, seulement si elle est déjà construite
      const s = d.plansSport[lundiDe(jour)]?.jours[jour];
      if (s && s.type !== "repos" && !s.pause) ajouter("seance", jour, "Séance du jour", `Ta séance ${r.seance.heure >= "17:00" ? "de ce soir" : "du jour"} : ${s.titre}.`, "/sport");
    }
    if (r.pesee.on && joursPesee.includes(JOURS[jourSemaine(jour)].id) && !pesees.some((p) => p.date === jour)) ajouter("pesee", jour, "Pesée", "Pense à te peser.", "/suivi");
    if (r.bilan.on && jourSemaine(jour) === 6 && bilanVu !== jour) ajouter("bilan", jour, "Bilan", "Ton bilan de la semaine est prêt.", "/bilan");
  }

  if (r.felicitations.on) {
    const feliciter = (cle: string, debut: number, titre: string, texte: string, lien: string) => poser(cle, "felicitation", debut, DUREE_FELICITATION, titre, texte, lien);
    const pc = d.profil.parcours;
    if (pc?.felicitation) feliciter(`palier-${pc.debut}-${pc.felicitation.palier}`, instantLocal(pc.felicitation.date, "00:00"), `Palier ${pc.felicitation.palier} atteint !`, `Ton poids moyen sur 7 jours est passé à ${fmt(pc.felicitation.poids, 1)} kg. Bravo !`, "/");
    if (pc?.atteint) feliciter(`objectif-${pc.debut}`, instantLocal(pc.atteint.date, "00:00"), "Objectif atteint !", `Ton poids moyen sur 7 jours est à ${fmt(pc.atteint.poids, 1)} kg. Bravo, ouvre l’appli pour choisir la suite.`, "/");
    for (const s of d.seances)
      if (s.records?.length && s.noteeLe) feliciter(`record-${s.id}`.slice(0, 80), Date.parse(s.noteeLe), s.records.length > 1 ? "Nouveaux records !" : "Nouveau record !", s.records.join(" · "), "/suivi");
  }
  return liste;
}
