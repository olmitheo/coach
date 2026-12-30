# Le scan de code-barres

## Comment ça marche
1. La caméra s'ouvre seulement dans « Scanner un produit », et s'arrête dès qu'un code est lu, que le panneau se ferme ou que l'appli passe en arrière-plan.
2. Les images vont au lecteur (`/scan/lecteur.js`), qui tourne dans le téléphone. Elles ne partent nulle part.
3. Un produit déjà gardé est reconnu tout de suite, même sans réseau.
4. Sinon, notre serveur (`/api/produit`) demande la fiche à Open Food Facts, qui reçoit seulement le code-barres.
5. La saisie du code à la main reste toujours possible.

## La sécurité
- **`'wasm-unsafe-eval'`** n'est permis à aucune page. Le lecteur est un Worker avec sa propre CSP (`next.config.ts`) : lui seul peut utiliser WebAssembly. `'unsafe-eval'` reste interdit partout.
- **Aucun CDN** : la bibliothèque `zxing-wasm` télécharge par défaut son fichier chez jsDelivr. `scripts/preparer-scan.mjs` retire cette adresse, et la CSP du lecteur bloque tout autre site.
- **Version figée** dans `package.json` et `package-lock.json`. La construction échoue si la version ou l'empreinte du `.wasm` change.
- **Chargé à l'ouverture du scan** seulement (environ 1 Mo), puis gardé par le service worker pour le mode avion.
- **Caméra** : `Permissions-Policy: camera=(self)`, notre site seulement.
- `npm run verifier-scan`, après un build, contrôle ces points.

## Mettre à jour zxing-wasm
Relire les changements et `npm audit`, installer avec `--save-exact`, puis changer la version et l'empreinte dans `scripts/preparer-scan.mjs`.
