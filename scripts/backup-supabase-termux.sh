#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

# Sauvegarde logique PostgreSQL en format custom. Aucun secret n'est affiché.
command -v pg_dump >/dev/null 2>&1 || { echo "pg_dump absent. Installe-le avec: pkg install postgresql"; exit 1; }
read -r -s -p "URL PostgreSQL Supabase (connexion directe ou pooler) : " SUPABASE_DB_URL
printf '\n'
[ -n "$SUPABASE_DB_URL" ] || { echo "URL vide."; exit 1; }
BACKUP_DIR="${HOME}/dash-flash-backups"
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/dash-flash-${STAMP}.dump"
export PGDATABASE="$SUPABASE_DB_URL"
pg_dump --format=custom --no-owner --no-acl --file "$OUT"
sha256sum "$OUT" > "$OUT.sha256"
unset SUPABASE_DB_URL PGDATABASE
echo "Sauvegarde créée : $OUT"
echo "Somme SHA256 : $OUT.sha256"
echo "Conserve une copie hors du téléphone. Ne lance pas pg_restore --clean sur la base de production."
