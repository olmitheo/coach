import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import { cspHorsLigne } from "./src/lib/csp-hors-ligne";

const enDev = process.env.NODE_ENV === "development";

// Seulement pour /offline et le service worker, à leur propre adresse : aucune donnée n'y est affichée.
// Quand /offline remplace une page sans réseau, le service worker lui donne une CSP plus stricte (src/app/sw.ts).
const cspSansDonnees = cspHorsLigne(`'unsafe-inline'${enDev ? " 'unsafe-eval'" : ""}`, "'unsafe-inline'");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...["/offline", "/serwist/:fichier*"].map((source) => ({
        source,
        headers: [{ key: "Content-Security-Policy", value: cspSansDonnees }],
      })),
      {
        // Toujours revérifié, pour que les mises à jour arrivent
        source: "/serwist/:fichier*",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
