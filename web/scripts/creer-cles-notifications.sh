#!/bin/bash
# Crée les clés des notifications et les range dans les secrets de coach-europe : npm run creer-cles-notifications
# À lancer une seule fois : de nouvelles clés coupent les rappels de tous les téléphones déjà abonnés.
# Les clés ne sont jamais affichées. Elles passent par un fichier temporaire, lisible par toi seul,
# effacé à la fin, même en cas d'erreur ou d'interruption (npx ne sait pas transmettre un « <(…) »).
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

FICHIER=""
trap '[ -z "$FICHIER" ] || rm -f "$FICHIER"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP
FICHIER=$(mktemp "${TMPDIR:-/tmp}/coach-cles.XXXXXX")
chmod 600 "$FICHIER"
creer > "$FICHIER"
if ! npx supabase secrets set --remote="$PROJET" --env-file "$FICHIER" --yes >/dev/null; then
  echo "L'envoi à Supabase a échoué. Relance la commande : si les clés y sont déjà, rien ne changera."
  exit 1
fi
rm -f "$FICHIER"

APRES=$(npx supabase secrets list --remote="$PROJET" --output-format json 2>/dev/null)
case "$APRES" in
  *VAPID_PRIVATE_KEY*) ;;
  *) echo "Les clés n'ont pas été rangées. Relance la commande."; exit 1 ;;
esac
echo "C'est fait : VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY sont dans les secrets de coach-europe."
