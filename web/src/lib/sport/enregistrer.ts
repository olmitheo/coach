import { lundiDe } from "@/lib/calculs/dates";
import type { DonneesSport, Evenement, PlansSport, Profil, Seance } from "@/lib/types";
import { nouveauxRecords } from "./records";
import { majReferencesDepuis } from "./references";
import { reorganiser } from "./semaine";

/** Une séance vient d'être notée : ses charges, ses records, les références et la suite de la semaine */
export function enregistrerSeance(d: DonneesSport, donnees: Seance, aujourdhui: string): { seance: Seance; seances: Seance[]; profil: Profil; plansSport: PlansSport; evenements: Evenement[] } {
  const seance: Seance = { ...donnees };
  // Les charges notées pendant la séance deviennent aussi des références (la série la plus lourde)
  if (seance.series) {
    const charges: NonNullable<Seance["charges"]> = {};
    Object.entries(seance.series).forEach(([id, liste]) => {
      const faites = liste.flatMap((x) => (x.fait && x.kg && x.kg > 0 && Number(x.reps) > 0 ? [{ kg: x.kg, reps: Number(x.reps) }] : []));
      if (faites.length) charges[id] = faites.reduce((a, b) => (b.kg > a.kg ? b : a));
    });
    if (Object.keys(charges).length) seance.charges = charges;
  }
  const evenements: Evenement[] = [];
  const records = nouveauxRecords(d.seances, seance);
  if (records.length) {
    seance.records = records;
    evenements.push({ cle: `record-${seance.id}`, titre: records.length > 1 ? "Nouveaux records !" : "Nouveau record !", texte: records.join(" · "), lien: "#suivi" });
  }
  const seances = [...d.seances, seance];
  const profil = majReferencesDepuis({ ...d, seances }, seance);
  return { seance, seances, profil, plansSport: reorganiser({ ...d, seances, profil }, aujourdhui, lundiDe(seance.date)), evenements };
}
