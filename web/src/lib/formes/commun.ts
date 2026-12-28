import { z } from "zod";

// Règles communes à toutes les formes :
// - un champ inconnu est gardé (looseObject), jamais effacé en silence ;
// - les textes et les listes ont une taille maximale.

export const jour = z.iso.date();
export const instant = z.iso.datetime({ offset: true });
export const texte = (max = 200) => z.string().max(max);
export const id = z.string().min(1).max(80);
export const liste = <T extends z.ZodType>(forme: T, max: number) => z.array(forme).max(max);
export const kcalParJour = z.number().min(500).max(10_000);
export const kilos = z.number().min(20).max(400);
export const grammes = z.number().min(0).max(20_000);
export const periode = z.looseObject({ debut: jour, fin: jour });

export type Lecture<T> = { ok: true; donnees: T } | { ok: false; erreurs: string[] };

/**
 * Contrôle des données lues. En cas d'erreur, on dit quel champ pose problème et pourquoi,
 * sans jamais répéter la valeur : ce sont des données de santé.
 */
export function lire<T>(forme: z.ZodType<T>, donnees: unknown): Lecture<T> {
  const r = forme.safeParse(donnees);
  if (r.success) return { ok: true, donnees: r.data };
  return { ok: false, erreurs: r.error.issues.map((i) => `${i.path.join(".") || "(racine)"} : ${i.code}`) };
}
