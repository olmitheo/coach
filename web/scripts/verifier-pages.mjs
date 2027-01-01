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
// Sans accord pour les données de santé, seules ces pages s'ouvrent : donner son accord, exporter, supprimer
const pagesSansAccord = [...lire("src/lib/accord.ts").match(/PAGES_SANS_ACCORD = \[(.*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => `src/app/(prive)${m[1]}/page.tsx`);
for (const page of pagesSansAccord) if (!privees.includes(page)) erreurs.push(`Page sans accord introuvable : ${page}`);
for (const page of privees) {
  const garde = pagesSansAccord.includes(page) ? "exigerUtilisateur" : "exigerAccord";
  if (!lire(page).includes(`await ${garde}()`)) erreurs.push(`${garde}() manque dans ${page}`);
}
if (privees.length === 0)
  erreurs.push("Aucune page privée trouvée : le contrôle ne lit plus rien.");

// Une adresse de données vérifie elle-même le compte et l'origine de la demande
const ADRESSES_SANS_ACCORD = ["src/app/api/export/route.ts", "src/app/api/supprimer-compte/route.ts"];
const adresses = globSync("src/app/api/**/route.ts", { cwd: racine });
for (const adresse of adresses) {
  const code = lire(adresse);
  if (!/await lireUtilisateur\(\)/.test(code) || !/vientDeChezNous\(demande\)/.test(code))
    erreurs.push(`Compte ou origine non vérifiés dans ${adresse}`);
  if (!ADRESSES_SANS_ACCORD.includes(adresse) && !/await lireAccord\("sante"\)/.test(code)) erreurs.push(`Accord non vérifié dans ${adresse}`);
}

// Le retour de Whoop vient d'un autre site : pas d'origine à vérifier, mais toujours le compte
for (const adresse of globSync("src/app/whoop/**/route.ts", { cwd: racine }))
  if (!/await lireUtilisateur\(\)/.test(lire(adresse)) || !/await lireAccord\("whoop"\)/.test(lire(adresse))) erreurs.push(`Compte non vérifié dans ${adresse}`);

if (erreurs.length > 0) {
  console.error(erreurs.join("\n"));
  process.exit(1);
}
console.log(`Pages correctes : ${privees.length} pages privées et ${adresses.length} adresse(s) de données protégées.`);
