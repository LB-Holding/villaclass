<?php
/**
 * Creazione/aggiornamento utenti. Attivo SOLO se 'setup_token' in config.php non è vuoto.
 * Uso (dal browser, una volta):
 *   https://studio.tuodominio.it/api/setup.php?token=TOKEN&user=ryan&name=Ryan&pin=123456
 *   facoltativi: &lang=it|de|en (lingua predefinita), &admin=1 (può gestire gli utenti dalla finestra «Utenti»)
 * Poi rimettere 'setup_token' => '' in config.php.
 */
require __DIR__ . '/bootstrap.php';

$token = (string)($CFG['setup_token'] ?? '');
if ($token === '' || !hash_equals($token, (string)($_GET['token'] ?? ''))) {
    fail('Setup disattivato', 403);
}

$user = str($_GET['user'] ?? '', 50);
$name = str($_GET['name'] ?? $user, 100);
$pin  = (string)($_GET['pin'] ?? '');

if (!preg_match('/^[a-z0-9_.-]{3,50}$/', $user)) {
    fail('Username: 3-50 caratteri minuscoli, numeri, . _ -');
}
if (strlen($pin) < 6) {
    fail('Il PIN deve avere almeno 6 caratteri');
}

db()->prepare('INSERT INTO users (username, display_name, pin_hash) VALUES (?, ?, ?)
               ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), pin_hash = VALUES(pin_hash), active = 1')
    ->execute([$user, $name, password_hash($pin, PASSWORD_DEFAULT)]);

$st = db()->prepare('SELECT id FROM users WHERE username = ?');
$st->execute([$user]);
$uid = (int)$st->fetchColumn();
if (isset($_GET['lang'])) {
    saveLanguage($uid, str($_GET['lang'], 2));
}
if (isset($_GET['admin'])) {
    withUserSettings(fn() => db()->prepare('INSERT INTO user_settings (user_id, is_admin) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE is_admin = VALUES(is_admin)')->execute([$uid, $_GET['admin'] === '1' ? 1 : 0]));
}

out(['ok' => true, 'user' => $user, 'hint' => 'Ora disattiva setup_token in config.php']);
