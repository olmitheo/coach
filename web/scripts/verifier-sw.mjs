// Après `npm run build` : vérifie que le service worker ne garde que des
// fichiers communs et la page /offline. Aucune page privée dans le cache.
import { readFileSync } from "node:fs";

const PERMIS = [
  /^\/_next\/static\/[\w\-./~]+\.(js|css|woff2)$/,
  /^\/icons\/[\w-]+\.png$/,
  /^\/apple-touch-icon\.png$/,
  /^\/offline$/,
];
const STRATEGIES_INTERDITES =
  /\b(defaultCache|NetworkFirst|CacheFirst|CacheOnly|StaleWhileRevalidate)\b/;

const lire = (chemin) =>
  readFileSync(new URL(`../${chemin}`, import.meta.url), "utf8");

const erreurs = [];

const construit = lire(".next/server/app/serwist/sw.js.body");
const adresses = [
  ...construit.matchAll(
    /\{(?=[^{}]*\brevision:)[^{}]*\burl:\s*["'`]([^"'`]+)["'`][^{}]*\}/g,
  ),
].map((trouve) => trouve[1]);

for (const adresse of adresses) {
  if (!PERMIS.some((regle) => regle.test(adresse)))
    erreurs.push(`Adresse interdite dans le cache : ${adresse}`);
}
if (!adresses.includes("/offline"))
  erreurs.push("La page /offline n'est pas dans le cache.");
if (!adresses.some((adresse) => adresse.startsWith("/_next/static/")))
  erreurs.push("Aucun fichier commun trouvé : le contrôle ne lit plus rien.");

const source = lire("src/app/sw.ts").replace(/\/\/.*$/gm, "");
// Une seule exception : le lecteur de code-barres, deux fichiers communs
const EXCEPTION = 'matcher: ({ url, sameOrigin }) => sameOrigin && LECTEUR.includes(url.pathname),\n      handler: new NetworkFirst(';
if (source.split(EXCEPTION).length !== 2 || !source.includes('const LECTEUR = ["/scan/lecteur.js", "/scan/zxing_reader.wasm"];'))
  erreurs.push("La règle du lecteur de code-barres a changé : à relire.");
const strategie = source.replace(EXCEPTION, "").replace(/^import .*$/gm, "").match(STRATEGIES_INTERDITES);
if (strategie) erreurs.push(`Stratégie de cache interdite : ${strategie[1]}`);

if (erreurs.length > 0) {
  console.error(erreurs.join("\n"));
  process.exit(1);
}
console.log(`Service worker correct : ${adresses.length} fichiers gardés.`);
