/** Lit un nombre tapé à la française (« 87,5 » ou « 87.5 »). null si vide ou illisible. */
export function lireNombre(texte: unknown): number | null {
  if (texte === null || texte === undefined) return null;
  const propre = String(texte).trim().replace(",", ".");
  if (propre === "") return null;
  const n = Number(propre);
  return Number.isFinite(n) ? n : null;
}

/** Écrit un nombre à la française : 1480 → « 1 480 », 87.8 → « 87,8 » */
export function fmt(nombre: number, decimales = 0): string {
  return Number(nombre).toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
}
