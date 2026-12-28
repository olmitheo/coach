// Le sport enregistré par Whoop → le type de séance de l'appli

const nettoyer = (sport: string | null | undefined) => String(sport || "").toLowerCase().replace(/[_-]/g, " ");

export function typeDepuisWhoop(sport: string | null | undefined): string {
  const s = nettoyer(sport);
  if (/padel|paddle ?tennis|^tennis/.test(s)) return "padel"; // le tennis compte comme du padel
  if (/walk|hik|ruck|stroller/.test(s)) return "marche"; // avant « track », « run »…
  if (/run|jog|track/.test(s)) return "footing";
  if (/cycl|spin|bik|velo/.test(s)) return "velo";
  if (/row/.test(s)) return "rameur";
  if (/weight|strength|power|functional|crossfit|body ?build|calisthenics/.test(s)) return "muscu";
  if (/yoga|stretch|pilates|mobility/.test(s)) return "mobilite";
  return "autre";
}

/** Les activités qui ne sont pas des séances de sport (« activity » : Whoop n'a pas reconnu le sport) */
export function activiteLegereWhoop(sport: string | null | undefined): boolean {
  const s = nettoyer(sport || "activity").trim();
  return typeDepuisWhoop(s) === "marche" || /^(activity|other|sauna|steam room|ice bath|cold plunge|meditation|breathwork|massage.*|commuting|driving|cooking|cleaning|household.*|yard ?work|gardening|gaming|shopping|childcare|napping|sleep)$/.test(s);
}
