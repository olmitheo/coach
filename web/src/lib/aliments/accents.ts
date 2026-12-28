/** « Pâtes » et « pates », « Œuf » et « oeuf » doivent se trouver pareil */
export function sansAccents(texte: string): string {
  return texte.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
