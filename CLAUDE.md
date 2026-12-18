# VillaClass (repo) – istruzioni per Claude

Contesto generale e storico: `C:\Claude\Scuola\CLAUDE.md`. Questo file descrive il codice.

## Stato (neueste oben)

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
- AI: `api/claude.php`, solo ambito «school», limite `daily_ai_calls` per utente, consumi in `usage_daily`.
- DB condiviso con Ryan AI (tabelle `ai_*` e `users`): non toccare quelle tabelle.

## Regole di sviluppo
- Mai segreti nel repo (`public/api/config.php` è in .gitignore).
- Cambi di schema: nuovo file in `sql/migrations/`, aggiornare anche `sql/schema.sql`.
- Bump `?v=` negli index.html quando cambiano JS/CSS.
- Testi dell'interfaccia: `public/locale.js` (it/de/en), l'ultimo `Object.assign` vince.
- Il root `.htaccess` del server viene ricomposto da `deploy/deploy.sh` (regole del repo + blocchi cPanel).
