import { STYLES_PHASE, stylePhase } from "@/lib/sport/seances";
import type { Flamme, Pesee, Profil } from "@/lib/types";
import { CHANGEMENT_MAXIMUM, type PropositionAjustement } from "./ajustement";
import { dateCourte } from "./dates";
import { enMaintienPrevu, enPause, enReprise, parcoursActif } from "./etapes";
import { fmt } from "./nombres";
import { MOTIFS_PAUSE, objectifAtteintEnCours } from "./parcours";

// Ce que l'accueil a à dire, avec les phrases de l'ancienne appli.

type CleRappel = "pause" | "atteint" | "palier" | "phase" | "nouvellePhase" | "bilan" | "courses" | "ajustement" | "flamme";
export type Rappel = { cle: CleRappel; titre: string; textes: string[] };
/** Une simple ligne, avec son explication derrière un « i » */
export type InfoParcours = { titre: string; nom: string; explication: string };

/** Pause, objectif, paliers et phases : le plus important d'abord. profil : celui d'aujourd'hui (donneesDuJour). */
export function rappelsParcours(p: Profil, pesees: Pesee[], aujourdhui: string): Rappel[] {
  if (enPause(p, aujourdhui) && p.pause)
    return [{
      cle: "pause", titre: `En pause · ${MOTIFS_PAUSE[p.pause.motif ?? ""] ?? "Pause"}`,
      textes: [`${p.pause.fin ? `Jusqu’au ${dateCourte(p.pause.fin)} inclus.` : "Sans date de fin."} Pas de séance imposée, et tes calories sont au maintien. Profite, et bouge si tu en as envie.`],
    }];
  // La question revient après une pause : elle reste là tant que la suite n'est pas choisie
  const atteint = objectifAtteintEnCours(p, pesees, aujourdhui);
  if (atteint)
    return [{
      cle: "atteint", titre: "Objectif atteint !",
      textes: [
        `Ton poids est passé à ${fmt(atteint.poids, 1)} kg : tu as atteint ton objectif de ${fmt(p.poidsVise ?? 0, 1)} kg. Bravo, c’est le résultat de semaines de régularité.`,
        "En attendant ton choix, tes calories sont au maintien : tu manges à ta dépense. Et maintenant ?",
      ],
    }];
  if (!parcoursActif(p)) return [];
  const pc = p.parcours;
  const rappels: Rappel[] = [];
  if (pc.felicitation)
    rappels.push({
      cle: "palier", titre: `Palier ${pc.felicitation.palier} atteint !`,
      textes: [`Ton poids moyen sur 7 jours est passé à ${fmt(pc.felicitation.poids, 1)} kg. Prochaine étape : ${fmt(pc.paliers[pc.felicitation.palier], 1)} kg.`],
    });
  if (pc.proposition)
    rappels.push({
      cle: "phase", titre: `Phase ${pc.phase.numero} terminée`,
      textes: ["Avant la phase suivante, tu peux faire 1 ou 2 semaines de maintien : tu manges à ta dépense, sans déficit, et les séances sont un peu plus légères. Ça aide le corps et la tête à tenir sur la durée."],
    });
  else if (!enMaintienPrevu(p, aujourdhui) && !pc.nouvellePhaseVue && pc.phase.numero > 1) {
    const style = STYLES_PHASE[stylePhase(pc.phase.numero)].texte;
    rappels.push({
      cle: "nouvellePhase", titre: `Phase ${pc.phase.numero} : c’est parti`,
      textes: [`${pc.phase.semaines} semaines. Tes calories sont recalculées sur ton poids actuel (${fmt(pc.phase.poidsDebut, 1)} kg), et tes séances changent de style${style ? ` : ${style.replace("Phase {n} : ", "").replace(/\.$/, "")}` : " : de nouveaux exercices"}.`],
    });
  }
  return rappels;
}

export function infosParcours(p: Profil, pesees: Pesee[], aujourdhui: string): InfoParcours[] {
  if (enPause(p, aujourdhui)) return [];
  const infos: InfoParcours[] = [];
  if (enReprise(p, aujourdhui) && p.reprise)
    infos.push({ titre: `Semaine de reprise jusqu’au ${dateCourte(p.reprise.fin)}`, nom: "Semaine de reprise", explication: "Une séance de moins cette semaine, et des séances de muscu plus courtes." });
  const maintien = !objectifAtteintEnCours(p, pesees, aujourdhui) && parcoursActif(p) && !p.parcours.proposition && enMaintienPrevu(p, aujourdhui) && p.parcours.maintien;
  if (maintien)
    infos.push({ titre: `Maintien jusqu’au ${dateCourte(maintien.fin)}`, nom: "Semaines de maintien", explication: `Calories à ta dépense, séances plus légères. La phase ${(p.parcours?.phase.numero ?? 0) + 1} commence ensuite.` });
  return infos;
}

const jours = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;

/** Le message de la flamme, seulement le jour où elle change */
export function rappelFlamme(f: Flamme, aujourdhui: string): Rappel | null {
  const m = f.message;
  if (!m || m.date !== aujourdhui) return null;
  if (m.type === "repart") return { cle: "flamme", titre: "Ta flamme", textes: [`Ta flamme repart à 1. Ton record reste de ${jours(f.record)}.`] };
  if (m.type === "gagne") return { cle: "flamme", titre: "Ta flamme", textes: [`${f.serie} jours d’affilée : tu gagnes un joker. Il protégera ta flamme si tu oublies un jour.`] };
  const deux = m.jokers > 1;
  return { cle: "flamme", titre: "Ta flamme", textes: [`Tu n’avais pas ouvert l’appli depuis ${deux ? "deux jours" : "hier"} : ${deux ? "deux jokers ont" : "un joker a"} protégé ta flamme. Elle est à ${f.serie} jours.`] };
}

/** D'où vient le nouvel objectif proposé */
export function pourquoiAjustement(pr: PropositionAjustement): string[] {
  const variation = Math.abs(pr.variation) < 0.05 ? "ton poids moyen est resté stable"
    : `ton poids moyen a ${pr.variation < 0 ? "baissé" : "augmenté"} de ${fmt(Math.abs(pr.variation), 1)} kg`;
  return [
    `Sur les 14 derniers jours, tu as mangé en moyenne ${fmt(Math.round(pr.kcalMoyennes))} kcal par jour (${pr.joursNotes} jours notés) et ${variation}.`,
    `Ta dépense réelle semble être d’environ ${fmt(Math.round(pr.depense / 10) * 10)} kcal par jour.${pr.limite ? ` Pour avancer prudemment, on la change de ${fmt(CHANGEMENT_MAXIMUM)} kcal au plus cette semaine.` : ""}`,
  ];
}
