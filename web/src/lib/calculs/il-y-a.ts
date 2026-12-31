/** « il y a 12 min ». Deux instants en millisecondes. */
export function ilYA(avant: number, maintenant: number): string {
  const min = Math.round((maintenant - avant) / 60_000);
  if (min < 2) return "à l’instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} jours`;
}
