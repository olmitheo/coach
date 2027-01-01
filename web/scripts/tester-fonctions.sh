#!/bin/bash
# Les fonctions Whoop, notifications et supprimer-compte, sur la base locale : npm run test:fonctions
# Demande Deno, et Supabase démarré en local avec la connexion : npm run db:start-complet
set -euo pipefail
cd "$(dirname "$0")/.."
# Des clés locales, les mêmes sur tous les ordinateurs. Jamais affichées pour autant.
CLES=$(npx supabase status -o env 2>/dev/null) || { echo "Supabase n'est pas démarré : npm run db:start-complet"; exit 1; }
lire() { printf '%s\n' "$CLES" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p"; }
SUPABASE_URL=$(lire API_URL)
SUPABASE_ANON_KEY=$(lire ANON_KEY)
SUPABASE_SERVICE_ROLE_KEY=$(lire SERVICE_ROLE_KEY)
export SUPABASE_URL SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY
[ -n "$SUPABASE_URL" ] && [ -n "$SUPABASE_SERVICE_ROLE_KEY" ] || { echo "Il manque la connexion : npm run db:start-complet"; exit 1; }
cd ../supabase/functions
deno check whoop/index.ts notifications/index.ts supprimer-compte/index.ts
deno test --allow-env --allow-net=127.0.0.1,localhost tests/
