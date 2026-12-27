import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const enDev = process.env.NODE_ENV === "development";

// Seulement pour /offline et le service worker, gardés dans le téléphone : un nonce
// n'y changerait jamais. Les autres pages ont la CSP stricte (src/lib/csp.ts).
const cspHorsLigne = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${enDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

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
        headers: [{ key: "Content-Security-Policy", value: cspHorsLigne }],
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
