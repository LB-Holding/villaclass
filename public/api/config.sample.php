<?php
/**
 * Configurazione – copiare in config.php e compilare.
 * config.php NON va mai su GitHub (vedi .gitignore): sul server resta quello esistente,
 * il deploy non lo tocca.
 */
return [
    // --- Database (cPanel → Database MySQL) ---
    'db_host' => 'localhost',
    'db_name' => 'utente_studio',
    'db_user' => 'utente_studio',
    'db_pass' => 'CAMBIAMI',

    // --- Anthropic API (console.anthropic.com → API Keys) ---
    'anthropic_key'   => 'sk-ant-...',
    'model_fast'      => 'claude-haiku-5-5',   // esercizi, spiegazioni, orale
    'model_smart'     => 'claude-sonnet-5-5',  // correzione esami (più precisa)

    // --- Limiti di sicurezza / costi ---
    'daily_ai_calls'  => 150,   // chiamate AI massime al giorno per utente
    'max_tokens'      => 1500,  // risposta massima per chiamata
    'max_upload_mb'   => 6,     // dimensione massima foto/PDF caricati

    // --- Solo per prove in locale senza HTTPS: false. Sul server resta true. ---
    'cookie_secure'   => true,

    // --- Setup iniziale (creazione utenti via setup.php) ---
    // Impostare una stringa lunga casuale; dopo aver creato gli utenti
    // rimettere a '' per disattivare setup.php.
    'setup_token'     => '',
];
