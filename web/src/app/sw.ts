/// <reference lib="esnext" />
/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import { cspHorsLigne } from "@/lib/csp-hors-ligne";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // Remplacé pendant le build par la liste des fichiers à garder
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Règle : aucune page privée ni réponse de serveur dans le cache.
// N'utilise pas `defaultCache` de Serwist : il garde les pages et /api.

// Les écrans qui savent s'afficher avec la copie du téléphone : sur un très mauvais réseau, on n'attend pas plus
const AVEC_COPIE = ["/", "/repas", "/sport", "/suivi", "/profil"];
const ATTENTE_SECONDES = 6;
const reseau = new NetworkOnly();
const reseauPresse = new NetworkOnly({ networkTimeoutSeconds: ATTENTE_SECONDES });

const base64 = (octets: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(octets)));

/**
 * La page /offline à la place de la page demandée. Elle va montrer des données : sa CSP n'autorise que
 * les scripts écrits dans cette page pendant le build, reconnus à leur empreinte. Un script glissé après est bloqué.
 */
async function pageHorsLigne(): Promise<Response> {
  const gardee = await serwist.matchPrecache("/offline");
  if (!gardee) return Response.error();
  const html = await gardee.text();
  const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => new TextEncoder().encode(m[1]));
  const empreintes = await Promise.all(scripts.map(async (s) => `'sha256-${base64(await crypto.subtle.digest("SHA-256", s))}'`));
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": cspHorsLigne(empreintes.join(" ")),
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    },
  });
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: async ({ request, url, event }) => {
        try {
          return await (AVEC_COPIE.includes(url.pathname) ? reseauPresse : reseau).handle({ request, event });
        } catch {
          return pageHorsLigne();
        }
      },
    },
    {
      // Changer d'onglet : si le réseau ne répond pas, Next.js recharge la page, et la règle du dessus prend le relais
      matcher: ({ request, url, sameOrigin }) => sameOrigin && request.headers.has("RSC") && AVEC_COPIE.includes(url.pathname),
      handler: reseauPresse,
    },
  ],
});

serwist.addEventListeners();
