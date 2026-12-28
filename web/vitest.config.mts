import path from "node:path";
import { defineConfig } from "vitest/config";

// Tout est lancé dans trois fuseaux : le résultat d'un calcul ne doit pas dépendre de l'endroit.
const FUSEAUX = ["Europe/Paris", "UTC", "America/New_York"];

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    projects: FUSEAUX.map((TZ) => ({
      extends: true,
      test: { name: TZ, include: ["tests/**/*.test.ts"], env: { TZ }, pool: "forks", testTimeout: 60_000 },
    })),
  },
});
