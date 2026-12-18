<?php
/**
 * Accesso unico per VillaClass e Villa Studio: nome utente + PIN (tabella users).
 * Gli account li crea solo il genitore (api/setup.php o phpMyAdmin): niente registrazione libera.
 *
 * POST {action:"login", username, pin} → {ok, account:{id, username, name}}
 * POST {action:"logout"}               → {ok, account:null}
 * POST {action:"me"}                   → {logged, account:{…}|null}
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$in = input();
$action = $in['action'] ?? '';

/** Dati pubblici dell'account per il frontend. */
function accountOf(int $uid): ?array
{
    $st = db()->prepare('SELECT id, username, display_name FROM users WHERE id = ? AND active = 1');
    $st->execute([$uid]);
    $row = $st->fetch();
    return $row ? ['id' => (int)$row['id'], 'username' => $row['username'], 'name' => $row['display_name']] : null;
}

switch ($action) {
    case 'login':
        $user = mb_strtolower(str($in['username'] ?? '', 50));
        $pin  = str($in['pin'] ?? '', 50);
        if ($user === '' || $pin === '') {
            fail('Inserisci nome utente e PIN', 400);
        }

        // Protezione brute force: max 5 tentativi falliti in 15 minuti per IP
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $st = db()->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND created_at > (NOW() - INTERVAL 15 MINUTE)');
        $st->execute([$ip]);
        if ((int)$st->fetchColumn() >= 5) {
            fail('Troppi tentativi. Riprova tra 15 minuti.', 429);
        }

        $st = db()->prepare('SELECT id, pin_hash FROM users WHERE username = ? AND active = 1');
        $st->execute([$user]);
        $row = $st->fetch();
        if (!$row || !password_verify($pin, $row['pin_hash'])) {
            db()->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]);
            fail('Nome utente o PIN errato', 401);
        }
        db()->exec('DELETE FROM login_attempts WHERE created_at < (NOW() - INTERVAL 30 DAY)');
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$row['id'];
        $account = accountOf((int)$row['id']);
        out(['ok' => true, 'name' => $account['name'], 'account' => $account]);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        out(['ok' => true, 'account' => null]);

    case 'me':
        $account = empty($_SESSION['uid']) ? null : accountOf((int)$_SESSION['uid']);
        if ($account === null && !empty($_SESSION['uid'])) {
            $_SESSION = []; // utente disattivato nel frattempo
        }
        out(['logged' => $account !== null, 'name' => $account['name'] ?? null, 'account' => $account]);

    default:
        fail('Azione sconosciuta');
}
