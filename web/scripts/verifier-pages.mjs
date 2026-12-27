// Après `npm run build` : aucune page privée ne peut s'afficher sans compte,
// et aucune page n'est fabriquée d'avance, car elle n'aurait pas de nonce.
import { globSync, readFileSync } from "node:fs";

const racine = new URL("../", import.meta.url);
const lire = (chemin) => readFileSync(new URL(chemin, racine), "utf8");
const erreurs = [];

// Fabriquées d'avance exprès : aucune donnée, et pas de CSP à nonce
const STATIQUES_PERMISES = [
  /^\/offline$/,
  /^\/serwist\//,
  /^\/manifest\.webmanifest$/,
  /^\/_global-error$/,
];

const { routes } = JSON.parse(lire(".next/prerender-manifest.json"));
for (const route of Object.keys(routes)) {
  if (!STATIQUES_PERMISES.some((regle) => regle.test(route)))
    erreurs.push(`Page fabriquée d'avance : ${route}`);
}
if (!routes["/offline"]) erreurs.push("/offline doit être fabriquée d'avance.");

const privees = globSync("src/app/(prive)/**/page.tsx", { cwd: racine });
for (const page of privees) {
  if (!/await exigerUtilisateur\(\)/.test(lire(page)))
    erreurs.push(`exigerUtilisateur() manque dans ${page}`);
}
if (privees.length === 0)
  erreurs.push("Aucune page privée trouvée : le contrôle ne lit plus rien.");

if (erreurs.length > 0) {
  console.error(erreurs.join("\n"));
  process.exit(1);
}
console.log(`Pages correctes : ${privees.length} pages privées protégées.`);
