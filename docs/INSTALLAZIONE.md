# Passaggio da Studio Esame a VillaClass (una volta sola)

Risultato: https://scuola.bellanova-cosmetics.com mostra VillaClass; Villa Studio è in `/studio/`. Account `ryan`, PIN, materiale e progressi restano. Il deploy fa da solo un backup completo della document root in `~/backups/`.

## 1. GitHub (repository privato)
1. Su github.com, nell'organizzazione **LB-Holding**: New repository → nome `villaclass` → **Private** → senza README.
2. Dirlo a Claude: carica il codice nel repository.

## 2. Chiave SSH per il server (cPanel ↔ GitHub)
1. cPanel → **SSH Access** → Manage SSH Keys → Generate a New Key (nome `github_villaclass`, senza passphrase) → poi **Manage → Authorize**.
2. Apri la chiave pubblica (View/Download, file `.pub`) e copiala.
3. GitHub → repository `villaclass` → Settings → **Deploy keys** → Add deploy key → incolla, **senza** "Allow write access".
4. cPanel → Terminal (se presente), una volta: `ssh -i ~/.ssh/github_villaclass -T git@github.com` e rispondi `yes`.
   Se il Terminal manca, chiedi al supporto Netsons di abilitarlo o di aggiungere github.com ai known_hosts.
   Il file `~/.ssh/config` deve contenere:
   ```
   Host github.com
     IdentityFile ~/.ssh/github_villaclass
   ```

## 3. Database (phpMyAdmin → `oujnlxzw_studio` → Importa)
Importa `sql/migrations/2026-12-18-villaclass.sql` (crea solo la tabella `agenda_state`).

## 4. Clonare e pubblicare
1. cPanel → **Git Version Control** → Create
   - Clone URL: `git@github.com:LB-Holding/villaclass.git`
   - Repository Path: `/home/oujnlxzw/repositories/villaclass`
   - Repository Name: `villaclass`
2. Manage → scheda **Pull or Deploy** → **Deploy HEAD Commit**.
   - non tocca `api/config.php` né la versione PHP impostata da cPanel nel `.htaccess`
   - toglie i file del vecchio Laboratorio (`api/lab.php`, `assets/lab.js`, …)

## 5. Controlli
- https://scuola.bellanova-cosmetics.com → finestra «Accedi» → `ryan` + PIN → agenda con «Ciao, Ryan!»
- un compito nuovo compare anche sul telefono dopo l'accesso
- «Apri Villa Studio» → Impara, Materiale, Progressi; chat con la gufetta
- https://scuola.bellanova-cosmetics.com/api/config.php → 403
- https://scuola.bellanova-cosmetics.com/api/lab.php → 404
- in `api/config.php` `setup_token` deve essere `''`

## 6. Google Classroom / Gmail (facoltativo)
Il client OAuth in `public/school-config.js` arriva dal progetto creato con ChatGPT. Nella Google Cloud Console di quel client aggiungi `https://scuola.bellanova-cosmetics.com` alle **origini JavaScript autorizzate**. Se il progetto Google non è tuo, crea un client nuovo e sostituisci l'ID.

## Aggiornamenti successivi
Claude fa le modifiche e le carica su GitHub → cPanel → Git Version Control → Manage → Pull or Deploy → **Update from Remote** → **Deploy HEAD Commit**. Se c'è un file nuovo in `sql/migrations/`, prima importarlo in phpMyAdmin.

## Creare o cambiare un account
Accedi come amministratore → icona account in alto → **Gestisci utenti**: nome, nome utente, PIN, lingua predefinita, accesso attivo.
Gli account non si cancellano, si disattivano (agenda e progressi restano).

### Primo amministratore (una volta sola)
1. In `api/config.php` imposta `'setup_token' => 'una-stringa-lunga-casuale'`.
2. Apri `https://scuola.bellanova-cosmetics.com/api/setup.php?token=…&user=nome&name=Nome&pin=PIN&lang=it&admin=1` (PIN di almeno 6 caratteri, lang = it, de o en).
   Se il nome utente esiste già, PIN e nome vengono sostituiti.
3. Rimetti `'setup_token' => ''`.
4. Il PIN nell'indirizzo resta nei registri del server: cambialo subito da «Gestisci utenti».

## Tornare indietro
cPanel → Gestione file → `~/backups/scuola-AAAAMMGG-hhmmss.tar.gz` → Estrai nella cartella home (sovrascrive `scuola.bellanova-cosmetics.com`). La tabella `agenda_state` può restare.
