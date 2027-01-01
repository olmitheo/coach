import { LIGNES_PAR_PAGE, NOMS_EXPORT, TABLES_EXPORT, type TableExport } from "@/lib/export-tables";

type Ligne = Record<string, unknown>;

async function lireTable(compte: string, table: TableExport | "compte"): Promise<Ligne[]> {
  const toutes: Ligne[] = [];
  for (;;) {
    const reponse = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compte, table, debut: toutes.length }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!reponse.ok) throw new Error(String(reponse.status));
    const { lignes } = (await reponse.json()) as { lignes?: Ligne[] };
    if (!Array.isArray(lignes)) throw new Error("réponse inattendue");
    toutes.push(...lignes);
    if (lignes.length < LIGNES_PAR_PAGE) return toutes;
  }
}

/** Tout ce que le compte contient. Une seule table illisible fait tout échouer : un export incomplet serait trompeur. */
export async function preparerExport(compte: string, maintenant: Date) {
  const [identite] = await lireTable(compte, "compte");
  const donnees: Partial<Record<TableExport, Ligne[]>> = {};
  for (const table of NOMS_EXPORT) donnees[table] = await lireTable(compte, table);
  return {
    application: "Coach",
    exporte_le: maintenant.toISOString(),
    compte: identite,
    contenu: Object.fromEntries(NOMS_EXPORT.map((t) => [t, { description: TABLES_EXPORT[t].description, lignes: donnees[t]!.length }])),
    donnees,
  };
}

/** iPhone : la feuille de partage (« Enregistrer dans Fichiers »). Ordinateur : un téléchargement. false : fermée sans rien choisir. */
export async function enregistrerFichier(fichier: File): Promise<boolean> {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] });
      return true;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return false;
    }
  }
  const adresse = URL.createObjectURL(fichier);
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = fichier.name;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
  return true;
}
