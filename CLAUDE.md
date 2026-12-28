# VillaClass (repo) – istruzioni per Claude

Contesto generale e storico: `C:\Claude\Scuola\CLAUDE.md`. Questo file descrive il codice.

## Stato (neueste oben)

### 2026-12-28 – Avviso AI e pagina privacy (ramo `avviso-ai-privacy`, da approvare da LB)
- Decisione LB: sito solo per il figlio e pochi account creati dall'amministratore; niente registrazione libera
- `public/privacy.html` (it/de/en, statica); link e avviso «Villa AI può sbagliare» in agenda, finestra di accesso, Villa Studio e chat
- Se cambiano i dati salvati o i servizi esterni, aggiornare `privacy.html` in tutte e tre le lingue
- «Appunti e foto» dell'agenda usa l'OCR sul dispositivo (villa.js); le foto in Villa Studio → Materiale vanno invece ad Anthropic

### 2026-12-28 – Villa Studio in it/de/en, contenuti AI nella lingua scelta, gestione utenti
- Decisione LB: anche spiegazioni, esercizi ed esami dell'AI seguono la lingua dell'app. Eccezioni (`langRule()` in `api/claude.php`): testi delle lingue straniere e testi della materia/prova di Italiano restano nella loro lingua
- Lingua predefinita per utente, applicata all'accesso; il menu lingua la aggiorna. Tabella `user_settings` (si crea da sola; separata da `users`, condivisa con Ryan AI)
- Finestra «Gestisci utenti» (icona account) solo per l'amministratore: `public/users.js` + `api/users.php`. Primo amministratore: `api/setup.php?...&admin=1` (docs/INSTALLAZIONE.md)
- Utente disattivato: perde l'accesso subito (`requireUser()` controlla `active`)
- Provato con PHP 8.3 + MariaDB + AI simulata + Chromium; la qualità dei testi AI in de/en va provata con la chiave vera

### 2026-12-18 – Pubblicato su scuola.bellanova-cosmetics.com, pubblicazione automatica
- cPanel Git Version Control: `/home/oujnlxzw/repositories/villaclass` (clone HTTPS con token GitHub di sola lettura)
- Cron ogni 5 minuti: `deploy/auto-pubblica.sh` → se c'è un commit nuovo su main: update + deploy (backup in ~/backups/); registro `~/logs/villaclass-auto.log`
- Quindi: ogni push su main va online entro 5 minuti → provare prima in XAMPP; migrazioni SQL da importare PRIMA del push
- `tools/pubblica.bat` non utilizzabile: Netsons non offre «Manage API Tokens»
- Prima pubblicazione automatica di prova: 18.12.2026 sera

### 2026-12-18 – Ambiente di prova locale in XAMPP
- http://localhost/villaclass/ (copia di `public/` in `C:\xampp\htdocs\villaclass`), installer `_locale/installa.php`, simulatore AI `_locale/mock-ai.php`
- DB locale `villaclass_local` (XAMPP MySQL), separato dal server; XAMPP con PHP 8.2.12: il codice non usa funzioni solo 8.3
- Aggiornare la copia locale: `tools/xampp/aggiorna-xampp.bat`
- Sul PC di LB: Apache XAMPP su porta 8080 (80 = IIS) → http://localhost:8080/villaclass/; DB = MySQL Server 8.2 (porta 3306), non il MySQL di XAMPP
- Google OAuth: progetto Google Cloud «VillaClass» (ID `villaclass`) di kninjaman9@gmail.com. ToDo: aggiungere lbellanova@gmail.com come Proprietario (IAM)

### 2026-12-18 – VillaClass sostituisce Studio Esame su scuola.bellanova-cosmetics.com (pronto, non pubblicato)
- Decisioni LB: stesso indirizzo; account unico con agenda nel DB MySQL; solo account creati dal genitore; repo privato in LB-Holding con deploy da cPanel
- Base: export ChatGPT v11 (identico alla versione PHP del 16.12) + Studio Esame v0.1 con fix formule; Laboratorio tolto
- Nuovi: `api/agenda.php` + tabella `agenda_state` (JSON per utente, revisione contro le sovrascritture tra dispositivi), `api/auth.php` con `account`, `api/chat.php` (Villa AI) con login
- Testato in locale: PHP 8.3 + MariaDB + API simulata + Chrome headless (accesso, agenda su 2 «dispositivi», conflitto 409, Villa Studio nel riquadro, chat, redirect senza login, deploy.sh su copia del vecchio sito)
- Da fare: repo GitHub, chiave SSH cPanel, migrazione SQL, primo deploy (docs/INSTALLAZIONE.md), origine Google OAuth

## Architettura
- Frontend vanilla JS, nessun build. VillaClass = radice di `public/`; Villa Studio = `public/studio/` (chiama `../api/`).
- Sessione PHP unica (cookie path `/`, SameSite Strict). Senza sessione: VillaClass mostra «Accedi», Villa Studio rimanda alla radice.
- Agenda: `app.js` tiene lo stato in memoria + copia in localStorage (`villaclass:agenda:<id>`), salva sul server 400 ms dopo ogni modifica; al ritorno sulla scheda ricarica dal server.
- Simboli matematici: `studio/assets/math.js` + `math.css` aggiungono il pulsante «√x» ai campi elencati in `FIELDS` (testo semplice, mai LaTeX); etichette it/de/en nello stesso file.
- AI: `api/claude.php`, solo ambito «school», limite `daily_ai_calls` per utente, consumi in `usage_daily`.
- DB condiviso con Ryan AI (tabelle `ai_*` e `users`): non toccare quelle tabelle.

## Regole di sviluppo
- Mai segreti nel repo (`public/api/config.php` è in .gitignore).
- Cambi di schema: nuovo file in `sql/migrations/`, aggiornare anche `sql/schema.sql`.
- Bump `?v=` negli index.html quando cambiano JS/CSS.
- Testi di Villa Studio: `public/studio/assets/i18n.js`, chiave = testo italiano; nell'HTML `data-t`, nei template `tt()`/`ta()`, altrove `T()`. I valori salvati (materie) restano in italiano.
- Testi dell'interfaccia di VillaClass: `public/locale.js` (it/de/en), l'ultimo `Object.assign` vince.
- Il root `.htaccess` del server viene ricomposto da `deploy/deploy.sh` (regole del repo + blocchi cPanel).
