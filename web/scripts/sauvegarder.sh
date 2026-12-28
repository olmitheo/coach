#!/bin/bash
# Sauvegarde une base Supabase dans ~/Sauvegardes-Coach/AAAA-MM-JJ, en lecture seule.
#
#   npm run sauvegarder -- IDENTIFIANT_DU_PROJET [HOTE_DU_POOLER]
#
# Le mot de passe est demandé sans s'afficher. Il n'est écrit nulle part.
# On donne au CLI une adresse complète, jamais l'identifiant seul : sans mot de passe,
# il créerait un accès temporaire dans le projet, et ce ne serait plus de la lecture seule.
# Toujours ${nom}, jamais $nom : en bash 3.2 et en UTF-8, un « … » collé au nom en ferait partie.
set -euo pipefail
umask 077 # fichiers lisibles par toi seul
cd "$(dirname "${0}")/.."

arreter() { echo "${1}" >&2; exit 1; }

projet="${1:-}"
pooler="${2:-}"
[[ "${projet}" =~ ^[a-z]{20}$ ]] || arreter "Indique l'identifiant du projet : 20 lettres minuscules."
if [ -n "${pooler}" ]; then
  [[ "${pooler}" =~ ^[a-z0-9-]+\.pooler\.supabase\.com$ ]] || arreter "L'hôte du pooler doit finir par .pooler.supabase.com."
fi
docker info >/dev/null 2>&1 || arreter "OrbStack n'est pas ouvert : ouvre-le, puis recommence."

dossier="${HOME}/Sauvegardes-Coach/$(date +%F)"
[ ! -e "${dossier}" ] || arreter "${dossier} existe déjà : renomme-le d'abord, rien n'est écrasé."

read -rsp "Mot de passe de la base (rien ne s'affiche), puis Entrée : " motdepasse
echo
[ -n "${motdepasse}" ] || arreter "Mot de passe vide : arrêt, rien n'a été contacté."
code="$(MDP="${motdepasse}" node -p 'encodeURIComponent(process.env.MDP)')"
if [ -n "${pooler}" ]; then
  adresse="postgresql://postgres.${projet}:${code}@${pooler}:5432/postgres"
else
  adresse="postgresql://postgres:${code}@db.${projet}.supabase.co:5432/postgres"
fi
# Seulement pour répéter la procédure sur une base locale et inventée
if [ -n "${ESSAI_PORT_LOCAL:-}" ]; then
  [[ "${ESSAI_PORT_LOCAL}" =~ ^[0-9]+$ ]] || arreter "ESSAI_PORT_LOCAL doit être un numéro de port."
  adresse="postgresql://postgres:${code}@127.0.0.1:${ESSAI_PORT_LOCAL}/postgres"
fi

mkdir -p "${HOME}/Sauvegardes-Coach"
chmod 700 "${HOME}/Sauvegardes-Coach"
encours="$(mktemp -d "${HOME}/Sauvegardes-Coach/.en-cours.XXXXXX")"
trap 'rm -rf "${encours}"' EXIT # jamais de sauvegarde à moitié faite

exporter() { # nom du fichier, puis options du CLI
  local fichier="${1}" journal
  shift
  echo "Sauvegarde : ${fichier}…"
  if ! journal="$(node_modules/.bin/supabase db dump --remote="${adresse}" "$@" -f "${encours}/${fichier}" 2>&1 </dev/null)"; then
    journal="${journal//"${code}"/***}"
    echo "${journal//"${motdepasse}"/***}" | tail -n 8 >&2
    arreter "Échec : aucune sauvegarde créée."
  fi
}

exporter roles.sql --role-only
exporter schema.sql
# La tâche Cron est exclue : restaurée ailleurs, elle appellerait encore l'ancien projet
exporter data.sql --data-only --use-copy \
  -x storage.buckets_vectors -x storage.vector_indexes -x cron.job -x cron.job_run_details

# Contrôles : les fichiers sont entiers. schema.sql n'a pas de ligne de fin, on compte ses tables.
for fichier in roles.sql data.sql; do
  [ "$(tail -n 1 "${encours}/${fichier}")" = "RESET ALL;" ] || arreter "${fichier} est incomplet : aucune sauvegarde créée."
done
tables="$(grep -c '^CREATE TABLE IF NOT EXISTS "public"' "${encours}/schema.sql" || true)"
donnees="$(grep -c '^COPY "public"' "${encours}/data.sql" || true)"
[ "${tables}" = 17 ] && [ "${donnees}" = 17 ] ||
  arreter "17 tables attendues, trouvé ${tables} dans schema.sql et ${donnees} dans data.sql : aucune sauvegarde créée."
mv "${encours}" "${dossier}"
trap - EXIT
echo "Sauvegarde terminée : ${dossier} (17 tables)."
