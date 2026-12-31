#!/bin/bash
# Crée les clés des notifications et les range dans les secrets de coach-europe : npm run creer-cles-notifications
# À lancer une seule fois : de nouvelles clés coupent les rappels de tous les téléphones déjà abonnés.
# Les clés ne sont ni affichées, ni écrites dans un fichier.
set -euo pipefail
cd "$(dirname "$0")/.."
PROJET=oedpbydboxwkodmzzxwg

creer() {
  node -e '
    const { publicKey, privateKey } = require("node:crypto").generateKeyPairSync("ec", { namedCurve: "P-256" });
    const { x, y } = publicKey.export({ format: "jwk" });
    const publique = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]).toString("base64url");
    console.log(`VAPID_PUBLIC_KEY=${publique}\nVAPID_PRIVATE_KEY=${privateKey.export({ format: "jwk" }).d}`);
  '
}

if ! NOMS=$(npx supabase secrets list --remote="$PROJET" --output-format json 2>/dev/null); then
  echo "Impossible de lire les secrets de coach-europe. Connecte-toi d'abord : npx supabase login"
  exit 1
fi
case "$NOMS" in
  *VAPID_PRIVATE_KEY*) echo "Les clés existent déjà : rien n'est changé."; exit 0 ;;
esac
npx supabase secrets set --remote="$PROJET" --env-file <(creer) --yes >/dev/null
APRES=$(npx supabase secrets list --remote="$PROJET" --output-format json 2>/dev/null)
case "$APRES" in
  *VAPID_PRIVATE_KEY*) ;;
  *) echo "Les clés n'ont pas été rangées. Relance la commande."; exit 1 ;;
esac
echo "C'est fait : VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY sont dans les secrets de coach-europe."
