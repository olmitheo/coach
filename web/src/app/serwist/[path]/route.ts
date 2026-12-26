import { createSerwistRoute } from "@serwist/turbopack";

// Le service worker est fabriqué une seule fois, pendant le build.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    // Les fichiers communs (JS, CSS, polices, icônes), jamais une page
    globPatterns: [
      ".next/static/**/*.{js,css,woff2}",
      "public/icons/*.png",
      "public/apple-touch-icon.png",
    ],
    // Nouveau numéro à chaque build : la page hors ligne reste à jour
    additionalPrecacheEntries: [
      { url: "/offline", revision: crypto.randomUUID() },
    ],
  });
