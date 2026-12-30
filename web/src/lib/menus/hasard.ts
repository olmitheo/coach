/**
 * Un hasard qui redonne la même suite pour le même texte : tant que rien ne change,
 * l'écran affiche les mêmes plats à chaque calcul.
 */
export function hasardDe(texte: string): () => number {
  let etat = 2166136261;
  for (let i = 0; i < texte.length; i += 1) etat = Math.imul(etat ^ texte.charCodeAt(i), 16777619);
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
