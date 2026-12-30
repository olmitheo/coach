// Après `npm run build` : le scan ne dépend que de notre site, et WebAssembly n'est permis qu'au lecteur.
import { globSync, readFileSync } from "node:fs";

const racine = new URL("../", import.meta.url);
const lire = (chemin) => readFileSync(new URL(chemin, racine), "utf8");
const erreurs = [];

if (/https?:\/\//.test(lire("public/scan/lecteur.js"))) erreurs.push("Adresse extérieure dans le lecteur.");

const { headers } = JSON.parse(lire(".next/routes-manifest.json"));
let lecteur = 0;
for (const { source, headers: entetes } of headers)
  for (const { key, value } of entetes) {
    if (key === "Permissions-Policy" && value !== "camera=(self), microphone=(), geolocation=()") erreurs.push(`Permissions-Policy inattendue : ${source}`);
    if (key !== "Content-Security-Policy") continue;
    if (/'unsafe-eval'/.test(value)) erreurs.push(`'unsafe-eval' dans la CSP de ${source}`);
    if (!/wasm-unsafe-eval/.test(value)) continue;
    if (source !== "/scan/:fichier*") erreurs.push(`WebAssembly permis hors du lecteur : ${source}`);
    lecteur += 1;
  }
if (lecteur !== 1) erreurs.push("La CSP du lecteur est introuvable.");
for (const fichier of ["src/lib/csp.ts", "src/lib/csp-hors-ligne.ts", "src/app/sw.ts"])
  if (/wasm-unsafe-eval/.test(lire(fichier))) erreurs.push(`WebAssembly permis dans ${fichier}`);

// Le lecteur ne doit pas se retrouver dans les fichiers communs, chargés par tout le monde
const fichiers = globSync(".next/static/**/*.js", { cwd: racine });
if (!fichiers.length) erreurs.push("Aucun fichier commun trouvé : le contrôle ne lit plus rien.");
for (const f of fichiers) if (/zxing|jsdelivr/i.test(lire(f).replaceAll("/scan/zxing_reader.wasm", ""))) erreurs.push(`Bibliothèque de scan dans ${f}`);

if (erreurs.length > 0) {
  console.error(erreurs.join("\n"));
  process.exit(1);
}
console.log("Scan correct : aucune adresse extérieure, WebAssembly permis au lecteur seulement.");
