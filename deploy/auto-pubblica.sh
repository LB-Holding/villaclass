#!/bin/bash
# Pubblicazione automatica di VillaClass (cron ogni 5 minuti su Netsons).
# Se su GitHub (main) c'è un commit nuovo: «Update from Remote» + «Deploy HEAD Commit»
# tramite la uapi locale di cPanel (nessun token API necessario). Altrimenti non fa nulla.
# Cron:  */5 * * * * /bin/bash /home/oujnlxzw/repositories/villaclass/deploy/auto-pubblica.sh >/dev/null 2>&1
{
set -u
REPO="/home/oujnlxzw/repositories/villaclass"
LOG="$HOME/logs/villaclass-auto.log"
LOCK="$HOME/.villaclass-auto.lock"
mkdir -p "$(dirname "$LOG")"
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

# Una sola esecuzione alla volta
exec 9>"$LOCK"
flock -n 9 || exit 0

# Log corto: tiene le ultime 500 righe
if [ -f "$LOG" ] && [ "$(wc -l < "$LOG")" -gt 1000 ]; then
  tail -n 500 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi

cd "$REPO" || { log "ERRORE: repository $REPO non trovato"; exit 1; }
if ! git fetch -q origin main 2>>"$LOG"; then
  log "ERRORE: git fetch fallito (token GitHub scaduto o revocato?)"; exit 1
fi
LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse origin/main)"
[ "$LOCAL" = "$REMOTE" ] && exit 0

log "Nuovo commit ${REMOTE:0:7} ($(git log -1 --format=%s origin/main)) – aggiorno e pubblico"
if ! /usr/bin/uapi VersionControl update repository_root="$REPO" branch=main >>"$LOG" 2>&1; then
  log "ERRORE: VersionControl update fallito"; exit 1
fi
if [ "$(git rev-parse HEAD)" != "$REMOTE" ]; then
  log "ERRORE: dopo l'update HEAD non coincide con GitHub"; exit 1
fi
if /usr/bin/uapi VersionControlDeployment create repository_root="$REPO" >>"$LOG" 2>&1; then
  log "Deploy avviato per ${REMOTE:0:7}"
else
  log "ERRORE: deploy non avviato"; exit 1
fi
exit 0
}
