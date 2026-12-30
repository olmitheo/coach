import type { Aliment } from "@/lib/types";

/** Un code tapé ou lu : 8 à 14 chiffres (EAN-8, UPC-A, EAN-13…), sinon null */
export function lireCodeBarres(texte: string): string | null {
  const code = texte.replace(/\D/g, "");
  return code.length >= 8 && code.length <= 14 ? code : null;
}

/** Un produit déjà gardé : reconnu sans réseau. Un UPC-A lu comme EAN-13 a un 0 de plus devant. */
export function alimentParCode(code: string, perso: Aliment[]): Aliment | null {
  const sans0 = (c: string) => c.replace(/^0+/, "");
  return perso.find((a) => !a.supprime && a.code && sans0(a.code) === sans0(code)) ?? null;
}
