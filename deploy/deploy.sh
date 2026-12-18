#!/bin/bash
# Deploy di VillaClass sulla document root di scuola.bellanova-cosmetics.com (Netsons/cPanel).
# Uso: bash deploy/deploy.sh /home/oujnlxzw/scuola.bellanova-cosmetics.com
# - fa un backup della document root in ~/backups/ (gli ultimi 10)
# - copia public/ SENZA toccare api/config.php, .well-known/, cgi-bin/, error_log
# - ricompone .htaccess: regole del repo + blocchi generati da cPanel già presenti
# - toglie i file del vecchio Studio Esame / Laboratorio non più usati
set -euo pipefail

TARGET="${1:?Manca la cartella di destinazione}"
SRC="$(cd "$(dirname "$0")/.." && pwd)/public"
[ -d "$TARGET" ] || { echo "Cartella $TARGET inesistente" >&2; exit 1; }
[ -f "$SRC/index.html" ] || { echo "public/ non trovata" >&2; exit 1; }

# 1) Backup
BACKUPS="$HOME/backups"
mkdir -p "$BACKUPS"
STAMP="$(date +%Y%m%d-%H%M%S)"
tar -czf "$BACKUPS/scuola-$STAMP.tar.gz" -C "$(dirname "$TARGET")" "$(basename "$TARGET")"
ls -1t "$BACKUPS"/scuola-*.tar.gz 2>/dev/null | tail -n +11 | xargs -r rm -f

# 2) Copia dei file (config.php e .htaccess della radice restano quelli del server)
if command -v rsync >/dev/null 2>&1; then
  rsync -rlt --exclude '/.htaccess' --exclude '/api/config.php' "$SRC/" "$TARGET/"
else
  ( cd "$SRC" && find . -type d -exec mkdir -p "$TARGET/{}" \; \
      && find . -type f ! -path './.htaccess' ! -path './api/config.php' -exec cp -p {} "$TARGET/{}" \; )
fi

# 3) .htaccess della radice: regole del repo + blocchi cPanel esistenti (versione PHP, ecc.)
HT="$TARGET/.htaccess"
NEW="$(mktemp)"
cat "$SRC/.htaccess" > "$NEW"
if [ -f "$HT" ]; then
  awk '/BEGIN cPanel-generated/{keep=1} keep{print} /END cPanel-generated/{keep=0; print ""}' "$HT" >> "$NEW"
fi
cp "$NEW" "$HT"
rm -f "$NEW"

# 4) File del vecchio Studio Esame non più usati (il Laboratorio è stato tolto)
for f in api/lab.php assets/app.js assets/style.css assets/icon.svg assets/lab.js assets/py-worker.js; do
  rm -f "$TARGET/$f"
done
rm -rf "$TARGET/assets/vendor"

# 5) config.php deve esistere
[ -f "$TARGET/api/config.php" ] || echo "ATTENZIONE: manca $TARGET/api/config.php (copiare da api/config.sample.php)" >&2

echo "Deploy completato in $TARGET (backup: $BACKUPS/scuola-$STAMP.tar.gz)"
