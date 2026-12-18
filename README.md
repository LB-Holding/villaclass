# VillaClass – scuola.bellanova-cosmetics.com

Un solo sito per la scuola di Ryan: l'interfaccia **VillaClass** (agenda, compiti, voti, promemoria, collegamenti a ClasseViva e Google) con dentro **Villa Studio** (l'ex Studio Esame: Impara, Esercitati, Esame scritto e orale, Materiale, Progressi) e **Villa AI**, la chat con la gufetta per le domande di scuola.

- Hosting: Netsons, cPanel `oujnlxzw`, document root `/home/oujnlxzw/scuola.bellanova-cosmetics.com`
- PHP 8.3 + MySQL `oujnlxzw_studio` (lo stesso DB di Studio Esame: utente `ryan`, PIN, materiale e progressi restano)
- AI: API Anthropic solo lato server (`public/api/claude.php`), chiave in `public/api/config.php` (non nel repo)
- Sviluppo: solo con Claude, codice su GitHub, deploy da cPanel → Git Version Control

## Struttura

```
public/                 → document root del sito
  index.html, *.js      → VillaClass (agenda)
  studio/               → Villa Studio + chat Villa AI (frontend)
  api/                  → backend PHP comune
    bootstrap.php       → config, sessione, DB, helper
    auth.php            → accesso nome utente + PIN (unico per tutto il sito)
    agenda.php          → agenda salvata sul server (tabella agenda_state)
    ai.php, chat.php    → Villa Studio e Villa AI (Claude)
    materials.php       → foto/PDF/testi caricati
    setup.php           → creazione account (solo con setup_token attivo)
    config.sample.php   → modello di config.php
sql/schema.sql          → schema completo (solo installazione nuova)
sql/migrations/         → modifiche da importare sul DB esistente
deploy/deploy.sh        → deploy sul server (backup, copia, .htaccess, pulizia)
.cpanel.yml             → avvia deploy.sh da cPanel
tools/xampp/            → installazione locale in XAMPP (non va sul server)
docs/INSTALLAZIONE.md   → primo passaggio da Studio Esame a VillaClass e GitHub
```

## Regole

- Niente registrazione libera: gli account li crea il genitore con `api/setup.php` (vedi docs).
- `public/api/config.php` non va mai su GitHub, in chat o su ChatGPT.
- Le modifiche al DB vanno in un nuovo file `sql/migrations/AAAA-MM-GG-descrizione.sql` e si importano a mano in phpMyAdmin prima del deploy.
- Dopo ogni modifica a JS/CSS aumentare il parametro `?v=` negli `index.html` (cache del browser).

## Prova in locale (XAMPP)

Vedi `tools/xampp/LEGGIMI.md`: http://localhost/villaclass/, installazione con `_locale/installa.php`
(database `villaclass_local`, AI simulata o chiave vera), aggiornamento con `tools/xampp/aggiorna-xampp.bat`.
