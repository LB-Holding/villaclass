<?php
/**
 * Installazione LOCALE di VillaClass in XAMPP (solo da questo PC, mai sul server).
 * Crea il database, importa lo schema, crea l'account e scrive api/config.php.
 * Aprire: http://localhost/villaclass/_locale/installa.php
 */
declare(strict_types=1);

if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    http_response_code(403);
    exit('Solo in locale.');
}
$root = dirname(__DIR__);
$cfgFile = $root . '/api/config.php';
$msg = '';
$ok = false;

function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
$v = fn(string $k, string $d = '') => (string)($_POST[$k] ?? $d);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        $dbHost = $v('db_host', '127.0.0.1');
        $dbUser = $v('db_user', 'root');
        $dbPass = $v('db_pass');
        $dbName = $v('db_name', 'villaclass_local');
        $user   = strtolower(trim($v('user', 'ryan')));
        $name   = trim($v('name', 'Ryan'));
        $pin    = $v('pin');
        $key    = trim($v('api_key'));

        if (!preg_match('/^[a-z0-9_]{1,64}$/', $dbName)) throw new RuntimeException('Nome database: solo a-z, 0-9, _');
        if (!preg_match('/^[a-z0-9_.-]{3,50}$/', $user)) throw new RuntimeException('Nome utente: 3-50 caratteri minuscoli, numeri, . _ -');
        if (strlen($pin) < 6) throw new RuntimeException('Il PIN deve avere almeno 6 caratteri');
        if ($key !== '' && !str_starts_with($key, 'sk-ant-')) throw new RuntimeException('La chiave API deve iniziare con sk-ant-');

        $pdo = new PDO("mysql:host=$dbHost;charset=utf8mb4", $dbUser, $dbPass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec("CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE `$dbName`");
        $sql = (string)file_get_contents(__DIR__ . '/schema.sql');
        foreach (array_filter(array_map('trim', preg_split('/;\s*\n/', preg_replace('/^--.*$/m', '', $sql)))) as $stmt) {
            $pdo->exec($stmt);
        }
        $pdo->prepare('INSERT INTO users (username, display_name, pin_hash) VALUES (?, ?, ?)
                       ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), pin_hash = VALUES(pin_hash), active = 1')
            ->execute([$user, $name ?: $user, password_hash($pin, PASSWORD_DEFAULT)]);

        // In locale l'account dell'installazione gestisce anche gli utenti
        $pdo->prepare('INSERT INTO user_settings (user_id, is_admin) SELECT id, 1 FROM users WHERE username = ?
                       ON DUPLICATE KEY UPDATE is_admin = 1')->execute([$user]);

        $base = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST']
              . rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
        $cfg = [
            'db_host' => $dbHost, 'db_name' => $dbName, 'db_user' => $dbUser, 'db_pass' => $dbPass,
            'anthropic_key' => $key !== '' ? $key : 'sk-simulata',
            'model_fast' => 'claude-haiku-5-5', 'model_smart' => 'claude-sonnet-5-5',
            'daily_ai_calls' => 150, 'max_tokens' => 1500, 'max_upload_mb' => 6,
            'cookie_secure' => false, 'setup_token' => '',
        ];
        if ($key === '') {
            $cfg['anthropic_url'] = $base . '/mock-ai.php'; // risposte finte, nessun costo
        }
        file_put_contents($cfgFile, "<?php\n// Configurazione LOCALE (XAMPP) – non copiare sul server.\nreturn " . var_export($cfg, true) . ";\n");
        $ok = true;
        $msg = 'Fatto: database «' . $dbName . '», account «' . $user . '», AI ' . ($key === '' ? 'simulata' : 'reale (chiave API)') . '.';
    } catch (Throwable $e) {
        $msg = 'Errore: ' . $e->getMessage();
    }
}
?><!doctype html>
<html lang="it"><head><meta charset="utf-8"><title>VillaClass – installazione locale</title>
<style>body{font:15px system-ui;max-width:560px;margin:40px auto;color:#241a3a}label{display:block;margin:10px 0 3px;font-weight:600}
input{width:100%;padding:8px;border:1px solid #cbbfe6;border-radius:8px;box-sizing:border-box}button,a.b{margin-top:16px;padding:10px 18px;background:#6d3fd1;color:#fff;border:0;border-radius:8px;font-weight:600;text-decoration:none;display:inline-block}
.m{padding:10px;border-radius:8px;background:#f1ecfb}small{color:#6b6080}</style></head><body>
<h1>VillaClass – installazione locale</h1>
<?php if ($msg): ?><p class="m"><?= h($msg) ?></p><?php endif; ?>
<?php if ($ok): ?><a class="b" href="../">Apri VillaClass</a><?php endif; ?>
<form method="post">
<p><small>XAMPP: avvia Apache e MySQL nel Control Panel. Di solito l'utente MySQL è <b>root</b> senza password.</small></p>
<label>Server MySQL</label><input name="db_host" value="<?= h($v('db_host', '127.0.0.1')) ?>">
<label>Utente MySQL</label><input name="db_user" value="<?= h($v('db_user', 'root')) ?>">
<label>Password MySQL</label><input name="db_pass" type="password" value="">
<label>Database (viene creato)</label><input name="db_name" value="<?= h($v('db_name', 'villaclass_local')) ?>">
<label>Nome utente VillaClass</label><input name="user" value="<?= h($v('user', 'ryan')) ?>">
<label>Nome visualizzato</label><input name="name" value="<?= h($v('name', 'Ryan')) ?>">
<label>PIN (almeno 6 caratteri)</label><input name="pin" type="password" required minlength="6">
<label>Chiave API Anthropic (facoltativa)</label><input name="api_key" type="password" placeholder="vuoto = AI simulata, nessun costo">
<button type="submit">Installa / aggiorna</button>
</form>
<p><small>Si può ripetere: il database non viene cancellato, l'account viene aggiornato.</small></p>
</body></html>
