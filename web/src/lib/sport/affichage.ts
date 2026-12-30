import { fmt } from "@/lib/calculs/nombres";
import type { DonneesSport, SeancePrevue } from "@/lib/types";
import type { Adaptation } from "./adaptation";
import { texteAllure } from "./bases";
import { chargeAffichee } from "./charges";
import { courseDeconseillee, exerciceDouloureux, ZONES_DOULEUR } from "./douleurs";
import { EXERCICES, exercicePourAffichage, lieuxPoidsDuCorps, texteExecution } from "./exercices";
import type { References } from "./references";
import { texteRepos } from "./seances";

// Les textes d'une séance prévue, tels que l'écran les montre.

export type ExerciceAffiche = {
  id: string;
  nom: string;
  /** « 4 × 8–10 à 60 kg · repos 2 min 30 » */
  prescription: string;
  remplace: string | null;
  consigne?: string | null;
  muscles: string;
  execution: string;
  conseilCharge: string | null;
};

const CHARGE_A_CHOISIR = "Charge : choisis-la pour qu’il te reste 2 répétitions en réserve à la fin de chaque série. Note-la après la séance : l’appli la retiendra.";
const CHARGE_CALCULEE = "Charge calculée pour garder 2 répétitions en réserve à la fin de chaque série.";

/** Les exercices d'une séance, vérifiés juste avant l'affichage : jamais un exercice bloqué, ni un qui sollicite une zone douloureuse */
export function exercicesAffiches(d: DonneesSport, s: SeancePrevue, date: string, adapt: Adaptation): { exercices: ExerciceAffiche[]; douloureux: number; retires: number } {
  const r = d.profil.sportReglages;
  const pris = new Set<string>();
  const exercices: ExerciceAffiche[] = [];
  let [douloureux, retires] = [0, 0];
  for (const e of s.exercices ?? []) {
    const v = exercicePourAffichage(d.profil, e.id, pris, s.mode === "poids" ? lieuxPoidsDuCorps(d.profil) : null);
    if (!v) { retires += 1; continue; }
    pris.add(v.id);
    if (exerciceDouloureux(d.seances, e.id, date)) { douloureux += 1; continue; }
    const cat = EXERCICES[e.id]?.cat ?? "haut";
    const charge = chargeAffichee(d, e, v, s, adapt);
    const kilos = charge ? ` à ${fmt(charge.kg, charge.kg % 1 ? 1 : 0)} kg${/halt[eè]re/i.test(v.nom) ? " par haltère" : ""}${charge.estimee ? " (charge estimée)" : ""}` : "";
    exercices.push({
      id: v.id, nom: v.nom, consigne: v.consigne, muscles: v.muscles,
      prescription: e.series ? `${e.series} × ${e.reps}${kilos}${e.repos ? ` · repos ${texteRepos(e.repos)}` : ""}` : e.duree ? `${e.duree} min` : "",
      remplace: v.remplace && (s.mode !== "poids" || v.raison === "bloque") ? `Remplace ${v.remplace} (${v.raison === "bloque" ? "exercice bloqué" : "selon ton matériel"})` : null,
      execution: texteExecution(v, (cat === "cardio" ? r?.niveauCourse : r?.niveauMuscu) ?? "pratique"),
      conseilCharge: charge ? CHARGE_CALCULEE : e.series && cat !== "gainage" && cat !== "mobilite" && v.lieu === "salle" ? CHARGE_A_CHOISIR : null,
    });
  }
  return { exercices, douloureux, retires };
}

/** L'allure de la séance, calculée avec les références. allure : à montrer en gras. */
export type TexteAllure = { avant: string; allure?: string; apres?: string };
export function allureAffichee(s: SeancePrevue, ref: References): TexteAllure[] {
  const type = s.allureType
    || (s.type === "cardio" ? { fractionne: "fractionne", footing: "facile", longue: "facile" }[s.sorte ?? ""] : null)
    || (s.type === "leger" && !s.veilleTournoi ? "tres-doux" : null);
  const a = ref.allures;
  if (!type || (!a && type === "tres-doux")) return [];
  if (!a) return [
    ...(s.allureTexte ? [{ avant: s.allureTexte }] : []),
    { avant: "Tes allures seront calculées après la séance test, ou dès que tu entres un temps de course dans les réglages du sport." },
  ];
  if (type === "tres-doux") return [{ avant: "Footing très doux : ", allure: `vers ${texteAllure(a.facile + 30)}`, apres: ", ou de la marche rapide." }];
  if (type === "facile") return [{ avant: "Footing à ", allure: texteAllure(a.facile), apres: " : allure facile, tu peux parler en phrases complètes." }];
  if (type === "seuil") return [{ avant: "Phases rapides à ", allure: texteAllure(a.seuil), apres: " (allure seuil), récupération en trottinant." }];
  return [{ avant: "Phases rapides à ", allure: texteAllure(a.fractionne), apres: `, récupération lente. Échauffement et retour au calme vers ${texteAllure(a.facile)}.` }];
}

/** Pourquoi cette séance : derrière le « i » */
export const pourquoiSeance = (s: SeancePrevue): string[] => [s.pourquoi, s.styleTexte, s.nouveaute, s.progres].filter((x) => !!x) as string[];

/** « 55 min · Intense » */
export function resumeSeance(s: SeancePrevue): string {
  const intensite = s.type === "repos" ? "" : s.legere ? "Allégée" : { intense: "Intense", modere: "Modérée", leger: "Légère", test: "Test", repos: "" }[s.intensite];
  return [s.duree ? `${s.duree} min` : "", intensite].filter(Boolean).join(" · ");
}

/** Une douleur notée déconseille cette séance */
export function alerteDouleur(d: DonneesSport, s: SeancePrevue, date: string): string | null {
  const douleur = courseDeconseillee(d.seances, date);
  if (!douleur) return null;
  if (s.type === "cardio" && /footing|longue|fractionne|agilite/.test(s.sorte ?? ""))
    return `Douleur ${ZONES_DOULEUR[douleur.zone]?.texte} notée : pas de course tant que ça fait mal. Remplace par de la mobilité douce ou du repos.`;
  return s.type === "padel" ? "Tu as noté une douleur : ne joue pas si elle est encore là." : null;
}

/** Une semaine plus légère : son nom, et pourquoi */
export const SEMAINES_LEGERES = {
  reprise: { nom: "Semaine de reprise", pourquoi: "Semaine de reprise après ta pause : une séance de moins, et des séances de muscu plus courtes." },
  maintien: { nom: "Semaine de maintien", pourquoi: "Semaine de maintien entre deux phases : une séance de moins, et des séances de muscu plus courtes." },
  dur: { nom: "Semaine allégée", pourquoi: "Tu as noté plusieurs séances « dures » la semaine dernière. Une séance de moins pour bien récupérer." },
};
