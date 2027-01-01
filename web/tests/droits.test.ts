import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { etatAccord, VERSIONS_ACCORD } from "@/lib/accord";
import { preparerExport } from "@/lib/donnees/preparer-export";
import { LIGNES_PAR_PAGE, NOMS_EXPORT, TABLES_EXPORT } from "@/lib/export-tables";

const COMPTE = "11111111-1111-4111-8111-111111111111";
const racine = path.resolve(import.meta.dirname, "../..");

describe("L'accord", () => {
  it("la dernière décision compte, et un texte changé redemande l'accord", () => {
    const version = VERSIONS_ACCORD.sante;
    expect(etatAccord("sante", null)).toBe("absent");
    expect(etatAccord("sante", { version, accorde: true })).toBe("donne");
    expect(etatAccord("sante", { version, accorde: false })).toBe("retire");
    expect(etatAccord("sante", { version: "ancienne", accorde: true })).toBe("absent");
    expect(etatAccord("sante", { version: "ancienne", accorde: false })).toBe("retire");
  });
});

describe("L'export", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Un faux serveur : nombre de lignes par table, et une table en panne */
  function servir(nombres: Record<string, number>, panne?: string) {
    vi.stubGlobal("fetch", async (_: string, { body }: { body: string }) => {
      const { compte, table, debut } = JSON.parse(body);
      expect(compte).toBe(COMPTE);
      if (table === panne) return new Response("{}", { status: 503 });
      if (table === "compte") return Response.json({ lignes: [{ id: COMPTE }] });
      const reste = Math.max(0, (nombres[table] ?? 0) - debut);
      return Response.json({ lignes: Array.from({ length: Math.min(reste, LIGNES_PAR_PAGE) }, (_, i) => ({ n: debut + i })) });
    });
  }

  it("chaque table de la base est exportée, ou réservée au serveur", () => {
    const dossier = path.join(racine, "supabase/migrations");
    const sql = readdirSync(dossier).map((f) => readFileSync(path.join(dossier, f), "utf8")).join("\n");
    const tables = [...sql.matchAll(/^create table public\.(\w+)/gm)].map((m) => m[1]);
    expect(tables.length).toBeGreaterThan(20);
    const absentes = tables.filter((t) => !(NOMS_EXPORT as string[]).includes(t)).sort();
    expect(absentes).toEqual(["coach_compteur", "notif_cle_cron", "photos_compteur", "whoop_etats"]);
  });

  it("jamais une clé : ni Whoop, ni celles du téléphone", () => {
    expect(TABLES_EXPORT.whoop_connexions.colonnes).toEqual(["connecte_le", "derniere_synchro"]);
    expect(TABLES_EXPORT.notif_abonnements.colonnes).toEqual(["fuseau", "modifie_le"]);
  });

  it("toutes les pages sont lues, sans trou ni double", async () => {
    servir({ lignes_repas: LIGNES_PAR_PAGE * 2, pesees: LIGNES_PAR_PAGE + 1, plats: 3 });
    const e = await preparerExport(COMPTE, new Date("2026-12-31T10:00:00Z"));
    expect(e.compte).toEqual({ id: COMPTE });
    expect(e.donnees.lignes_repas!.map((l) => l.n)).toEqual(Array.from({ length: LIGNES_PAR_PAGE * 2 }, (_, i) => i));
    expect([e.contenu.pesees.lignes, e.contenu.plats.lignes, e.contenu.favoris.lignes]).toEqual([LIGNES_PAR_PAGE + 1, 3, 0]);
    expect(Object.keys(e.donnees)).toEqual(NOMS_EXPORT);
  });

  it("une table illisible : pas de fichier du tout", async () => {
    servir({ pesees: 2 }, "consentements");
    await expect(preparerExport(COMPTE, new Date())).rejects.toThrow("503");
  });
});
