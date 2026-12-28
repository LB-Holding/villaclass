<?php
/**
 * Bootstrap comune: configurazione, sessione, DB, helper JSON.
 */
declare(strict_types=1);

$cfgFile = __DIR__ . '/config.php';
if (!is_file($cfgFile)) {
    http_response_code(500);
    exit(json_encode(['error' => 'config.php mancante']));
}
$CFG = require $cfgFile;

// Errori non gestiti: log + risposta JSON. Dettagli visibili solo in fase di setup
// (setup_token non vuoto), mai in produzione.
set_exception_handler(static function (Throwable $e) use ($CFG): void {
    error_log('[studio-esame] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    $debug = ($CFG['setup_token'] ?? '') !== '';
    echo json_encode(
        ['error' => 'Errore del server'] + ($debug ? ['detail' => $e->getMessage()] : []),
        JSON_UNESCAPED_UNICODE
    );
});

// Sessione sicura (cookie solo HTTPS, non accessibile da JS, same-site)
session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 30,
    // Cookie limitato alla cartella dell'app (funziona in sottocartella o sottodominio)
    'path'     => rtrim(dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/x.php')), '/\\') . '/',
    'secure'   => $CFG['cookie_secure'] ?? true, // solo per test locale in http: false
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function db(): PDO
{
    static $pdo = null;
    global $CFG;
    if ($pdo === null) {
        $pdo = new PDO(
            "mysql:host={$CFG['db_host']};dbname={$CFG['db_name']};charset=utf8mb4",
            $CFG['db_user'],
            $CFG['db_pass'],
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
    }
    return $pdo;
}

function out(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $msg, int $code = 400): never
{
    out(['error' => $msg], $code);
}

/** Legge il body JSON della richiesta (solo POST). */
function input(): array
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        fail('Metodo non consentito', 405);
    }
    $raw = file_get_contents('php://input') ?: '';
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

/** Restituisce l'ID utente loggato o termina con 401. */
function requireUser(): int
{
    if (empty($_SESSION['uid'])) {
        fail('Non autenticato', 401);
    }
    $uid = (int)$_SESSION['uid'];
    // Un utente disattivato perde l'accesso subito, anche con una sessione ancora aperta
    $st = db()->prepare('SELECT 1 FROM users WHERE id = ? AND active = 1');
    $st->execute([$uid]);
    if (!$st->fetchColumn()) {
        $_SESSION = [];
        fail('Non autenticato', 401);
    }
    return $uid;
}

const APP_LANGS = ['it', 'de', 'en'];

/**
 * Esegue $fn; se manca la tabella user_settings la crea e riprova (nessuna migrazione manuale necessaria).
 * Tabella separata perché users è condivisa con Ryan AI e non va modificata.
 */
function withUserSettings(callable $fn): mixed
{
    try {
        return $fn();
    } catch (PDOException $e) {
        if ($e->getCode() !== '42S02') {
            throw $e;
        }
        db()->exec("CREATE TABLE IF NOT EXISTS user_settings (
            user_id   INT UNSIGNED NOT NULL PRIMARY KEY,
            language  CHAR(2)      NULL,
            is_admin  TINYINT(1)   NOT NULL DEFAULT 0,
            CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        return $fn();
    }
}

/** Dati pubblici di un account attivo (language null = mai impostata). */
function accountOf(int $uid): ?array
{
    $row = withUserSettings(function () use ($uid) {
        $st = db()->prepare('SELECT u.id, u.username, u.display_name, s.language, s.is_admin
                             FROM users u LEFT JOIN user_settings s ON s.user_id = u.id
                             WHERE u.id = ? AND u.active = 1');
        $st->execute([$uid]);
        return $st->fetch();
    });
    return $row ? [
        'id' => (int)$row['id'], 'username' => $row['username'], 'name' => $row['display_name'],
        'language' => $row['language'], 'admin' => (bool)$row['is_admin'],
    ] : null;
}

/** Salva la lingua predefinita di un utente. */
function saveLanguage(int $uid, string $lang): void
{
    if (!in_array($lang, APP_LANGS, true)) {
        fail('Lingua non valida');
    }
    withUserSettings(fn() => db()->prepare('INSERT INTO user_settings (user_id, language) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE language = VALUES(language)')->execute([$uid, $lang]));
}

/** Stringa pulita e troncata. */
function str(mixed $v, int $max = 2000): string
{
    $s = trim((string)($v ?? ''));
    return mb_substr($s, 0, $max);
}
