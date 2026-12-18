# Pubblicare VillaClass

## Automatico (attivo dal 18.12.2026)
Sul server un processo Cron controlla GitHub ogni 5 minuti (`deploy/auto-pubblica.sh`).
Se su `main` c'è un commit nuovo esegue «Update from Remote» e «Deploy HEAD Commit»
(il deploy fa sempre un backup in `~/backups/`). Altrimenti non fa nulla.

- Flusso: Claude prova in XAMPP → push su GitHub → entro 5 minuti online.
- Registro: `/home/oujnlxzw/logs/villaclass-auto.log` (Gestione file).
- Migrazioni SQL nuove in `sql/migrations/`: importarle in phpMyAdmin PRIMA del push.

### Impostazione (una volta)
cPanel → **Processi Cron** → «Aggiungi nuovo processo cron»:
- Impostazione comune: «Ogni 5 minuti» (`*/5 * * * *`)
- Comando: `/bin/bash /home/oujnlxzw/repositories/villaclass/deploy/auto-pubblica.sh >/dev/null 2>&1`

### Fermare la pubblicazione automatica
cPanel → Processi Cron → elimina (o modifica) la riga. Si pubblica poi a mano:
Git Version Control → Manage → Pull or Deploy → Update from Remote → Deploy HEAD Commit.

## Alternativa (non disponibile su Netsons oggi)
`tools/pubblica.bat` richiede «Manage API Tokens» di cPanel, disattivato su questo piano.
