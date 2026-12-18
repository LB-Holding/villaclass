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
    return (int)$_SESSION['uid'];
}

/** Stringa pulita e troncata. */
function str(mixed $v, int $max = 2000): string
{
    $s = trim((string)($v ?? ''));
    return mb_substr($s, 0, $max);
}
