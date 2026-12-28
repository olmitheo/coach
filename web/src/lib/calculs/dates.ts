// Les dates : un jour s'écrit « 2026-12-17 » (une « clé »).
// Tout est calculé en UTC sur la clé : le résultat ne dépend ni du téléphone ni du serveur.
// L'instant présent et le fuseau sont toujours donnés par l'appelant.

const JOUR_MS = 86_400_000;

const deux = (n: number) => String(n).padStart(2, "0");

export function cleDepuisDate(date: Date): string {
  return `${date.getUTCFullYear()}-${deux(date.getUTCMonth() + 1)}-${deux(date.getUTCDate())}`;
}

/** Minuit UTC de ce jour */
export function dateDepuisCle(cle: string): Date {
  const [a, m, j] = cle.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j));
}

export function ajouterJours(cle: string, nombre: number): string {
  return cleDepuisDate(new Date(dateDepuisCle(cle).getTime() + nombre * JOUR_MS));
}

export function ecartEnJours(cleA: string, cleB: string): number {
  return Math.round((dateDepuisCle(cleB).getTime() - dateDepuisCle(cleA).getTime()) / JOUR_MS);
}

/** Les jours de debut à fin compris, un tous les « pas » jours (négatif : en remontant). Vide si fin est déjà dépassée. */
export function suiteDeJours(debut: string, fin: string, pas = 1): string[] {
  const nombre = Math.floor(ecartEnJours(debut, fin) / pas) + 1;
  return Array.from({ length: Math.max(0, nombre) }, (_, i) => ajouterJours(debut, i * pas));
}

/** 0 = lundi … 6 = dimanche */
export function jourSemaine(cle: string): number {
  return (dateDepuisCle(cle).getUTCDay() + 6) % 7;
}

export function lundiDe(cle: string): string {
  return ajouterJours(cle, -jourSemaine(cle));
}

export function joursDeLaSemaine(lundi: string): string[] {
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
}

/** Le jour et l'heure qu'il est dans un fuseau (« Europe/Paris ») */
export function momentLocal(instant: Date, fuseau: string): { jour: string; heure: number } {
  const morceaux = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  const lire = (type: string) => morceaux.find((m) => m.type === type)?.value ?? "";
  return { jour: `${lire("year")}-${lire("month")}-${lire("day")}`, heure: Number(lire("hour")) };
}

/** « Jeudi 17 décembre » */
export function dateLongue(cle: string): string {
  const texte = dateDepuisCle(cle).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** « 17 déc. » */
export function dateCourte(cle: string): string {
  return dateDepuisCle(cle).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
}
