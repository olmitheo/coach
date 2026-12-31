/// <reference lib="esnext" />
/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkFirst, NetworkOnly, Serwist } from "serwist";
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
const AVEC_COPIE = ["/", "/repas", "/sport", "/suivi", "/bilan", "/profil"];
const ATTENTE_SECONDES = 6;
const LECTEUR = ["/scan/lecteur.js", "/scan/zxing_reader.wasm"];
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
      "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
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
      // Le lecteur de code-barres, gardé après la première ouverture du scan : le même pour tous, aucune donnée
      matcher: ({ url, sameOrigin }) => sameOrigin && LECTEUR.includes(url.pathname),
      handler: new NetworkFirst({ cacheName: "scan", networkTimeoutSeconds: ATTENTE_SECONDES }),
    },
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

// ----- Les notifications -----
// Seulement une page de l'appli, jamais une adresse complète : un message ne peut pas envoyer ailleurs
const lienInterne = (lien: unknown) => (typeof lien === "string" && /^\/[a-z-]*$/.test(lien) ? lien : "/");
const texteDe = (x: unknown, secours: string) => (typeof x === "string" && x ? x.slice(0, 300) : secours);

self.addEventListener("push", (evenement) => {
  let recu: Record<string, unknown> = {};
  try {
    recu = evenement.data?.json() ?? {};
  } catch {} // l'iPhone exige une notification pour chaque message reçu, même illisible
  evenement.waitUntil(self.registration.showNotification(texteDe(recu.titre, "Coach"), {
    body: texteDe(recu.texte, "Ouvre l’appli pour voir la suite."),
    tag: texteDe(recu.tag, "coach"),
    icon: "/icons/icon-192.png",
    lang: "fr",
    data: { lien: lienInterne(recu.lien) },
  }));
});

self.addEventListener("notificationclick", (evenement) => {
  evenement.notification.close();
  const adresse = new URL(lienInterne(evenement.notification.data?.lien), self.location.origin).href;
  evenement.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const ouverte = fenetres.find((f) => f.visibilityState === "visible") ?? fenetres[0];
    if (!ouverte) return void (await self.clients.openWindow(adresse));
    try {
      await ouverte.focus();
      if (ouverte.url !== adresse) await ouverte.navigate(adresse);
    } catch {
      await self.clients.openWindow(adresse);
    }
  })());
});
