# Pubblicare con un doppio clic

`tools\pubblica.bat` fa quello che prima si faceva a mano in cPanel → Git Version Control → Pull or Deploy:
**Update from Remote** (scarica da GitHub) e **Deploy HEAD Commit** (pubblica sul sito, con backup in `~/backups/`).

## Una volta sola: token API di cPanel
1. cPanel → **Sicurezza → Manage API Tokens** (Gestisci token API) → **Create**.
2. Nome: `pubblica-villaclass`; scadenza: 1 anno; se possibile limita i permessi a Git Version Control.
3. Copia il token e salvalo in `C:\Claude\Scuola\VillaClass\cpanel-token.txt` (solo il token, una riga).
   Questo file NON è nel repository e non va mai inviato in chat.

## Ogni volta
1. Claude carica le modifiche su GitHub.
2. Doppio clic su `C:\Claude\Scuola\VillaClass\repo\tools\pubblica.bat`.
3. Deve comparire «Pubblicato». Se c'è una migrazione nuova in `sql/migrations/`, importala prima in phpMyAdmin.

Se il token scade o viene revocato: crearne uno nuovo e sostituire il contenuto di `cpanel-token.txt`.
