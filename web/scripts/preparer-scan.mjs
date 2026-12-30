// Avant `next build` et `next dev` : fabrique public/scan/, le lecteur de code-barres servi par notre site.
// Il est à part de l'appli pour deux raisons : il a sa propre CSP (next.config.ts), et il n'est chargé qu'à l'ouverture du scan.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { build } from "esbuild";

const racine = new URL("../", import.meta.url).pathname;
const paquet = `${racine}node_modules/zxing-wasm/`;
const sortie = `${racine}public/scan/`;
// La version et l'empreinte relues avant de les adopter. À changer ensemble, après contrôle, pour une mise à jour.
const VERSION = "3.1.9";
const EMPREINTE = "98354cd653ca45dd875673c34ab4b0e995672f3eda758d6ab79a1ed8b77811f1";

const installee = JSON.parse(readFileSync(`${paquet}package.json`, "utf8")).version;
const empreinte = createHash("sha256").update(readFileSync(`${paquet}dist/reader/zxing_reader.wasm`)).digest("hex");
if (installee !== VERSION || empreinte !== EMPREINTE) throw new Error("zxing-wasm n'est pas la version contrôlée : voir scripts/preparer-scan.mjs");

rmSync(sortie, { recursive: true, force: true });
mkdirSync(sortie, { recursive: true });
copyFileSync(`${paquet}dist/reader/zxing_reader.wasm`, `${sortie}zxing_reader.wasm`);
copyFileSync(`${paquet}LICENSE`, `${sortie}LICENCE.txt`);

let retirees = 0;
await build({
  entryPoints: [`${racine}src/scan/lecteur.ts`],
  outfile: `${sortie}lecteur.js`,
  bundle: true,
  minify: true,
  format: "iife",
  target: "safari16",
  logLevel: "warning",
  plugins: [{
    // Par défaut, la bibliothèque télécharge son .wasm chez jsDelivr : cette adresse est retirée du fichier
    name: "sans-cdn",
    setup: (b) => b.onLoad({ filter: /zxing-wasm\/dist\/es\/share\.js$/ }, ({ path }) => ({
      contents: readFileSync(path, "utf8").replace(/https:\/\/fastly\.jsdelivr\.net\/npm\/[^`]*`/g, () => (retirees++, "/scan/zxing_reader.wasm`")),
    })),
  }],
});
if (retirees !== 1 || /https?:\/\//.test(readFileSync(`${sortie}lecteur.js`, "utf8"))) throw new Error("Le lecteur contient encore une adresse extérieure.");
