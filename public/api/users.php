<?php
/**
 * Gestione utenti, solo per l'amministratore (user_settings.is_admin = 1).
 * Gli account non si cancellano (si perderebbero agenda e progressi): si disattivano.
 *
 * POST {action:"list"}                                          → {items:[{id, username, name, language, active, admin}]}
 * POST {action:"create", username, name, pin, language}         → {ok, id}
 * POST {action:"update", id, name, language, active, pin?}      → {ok}   (pin vuoto = resta quello attuale)
 * Errori: {error: codice}, tradotto dal frontend (users.js).
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$uid = requireUser();
if (!(accountOf($uid)['admin'] ?? false)) {
    fail('forbidden', 403);
}
$in = input();

$name = str($in['name'] ?? '', 100);
$pin  = is_string($in['pin'] ?? null) ? $in['pin'] : '';
$lang = str($in['language'] ?? '', 2);

/** PIN: 6-50 caratteri, senza spazi ai bordi (il login li toglie). */
function checkPin(string $pin): void
{
    if (mb_strlen($pin) < 6 || mb_strlen($pin) > 50 || trim($pin) !== $pin) {
        fail('pin');
    }
}

switch ($in['action'] ?? '') {
    case 'list':
        $rows = db()->query('SELECT u.id, u.username, u.display_name, u.active, s.language, s.is_admin
                             FROM users u LEFT JOIN user_settings s ON s.user_id = u.id
                             ORDER BY u.active DESC, u.display_name')->fetchAll();
        out(['items' => array_map(fn($r) => [
            'id' => (int)$r['id'], 'username' => $r['username'], 'name' => $r['display_name'],
            'language' => $r['language'], 'active' => (bool)$r['active'], 'admin' => (bool)$r['is_admin'],
        ], $rows)]);

    case 'create':
        $username = mb_strtolower(str($in['username'] ?? '', 60));
        if (!preg_match('/^[a-z0-9_.-]{3,50}$/D', $username)) {
            fail('username');
        }
        if (!in_array($lang, APP_LANGS, true)) {
            fail('language');
        }
        checkPin($pin);
        db()->beginTransaction();
        try {
            db()->prepare('INSERT INTO users (username, display_name, pin_hash) VALUES (?, ?, ?)')
                ->execute([$username, $name ?: $username, password_hash($pin, PASSWORD_DEFAULT)]);
        } catch (PDOException $e) {
            if ((int)($e->errorInfo[1] ?? 0) === 1062) {
                fail('taken', 409);
            }
            throw $e;
        }
        $id = (int)db()->lastInsertId();
        saveLanguage($id, $lang);
        db()->commit();
        out(['ok' => true, 'id' => $id]);

    case 'update':
        $id = (int)($in['id'] ?? 0);
        $active = ($in['active'] ?? true) === true;
        $st = db()->prepare('SELECT 1 FROM users WHERE id = ?');
        $st->execute([$id]);
        if (!$st->fetchColumn()) {
            fail('notfound', 404);
        }
        if ($name === '') {
            fail('name');
        }
        if (!in_array($lang, APP_LANGS, true)) {
            fail('language');
        }
        if ($id === $uid && !$active) {
            fail('self');
        }
        if ($pin !== '') {
            checkPin($pin);
        }
        db()->beginTransaction();
        db()->prepare('UPDATE users SET display_name = ?, active = ? WHERE id = ?')->execute([$name, (int)$active, $id]);
        if ($pin !== '') {
            db()->prepare('UPDATE users SET pin_hash = ? WHERE id = ?')->execute([password_hash($pin, PASSWORD_DEFAULT), $id]);
        }
        saveLanguage($id, $lang);
        db()->commit();
        out(['ok' => true]);

    default:
        fail('action');
}
