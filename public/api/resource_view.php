<?php
/**
 * Mostra un'esercitazione importata. La risposta è isolata con la CSP «sandbox» (impostata anche in
 * api/.htaccess): il file del docente gira in un'origine anonima, senza accesso a cookie o API di VillaClass.
 * GET ?id=123
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$uid = requireUser();
$st = db()->prepare('SELECT html FROM resources WHERE id = ? AND user_id = ?');
$st->execute([(int)($_GET['id'] ?? 0), $uid]);
$html = $st->fetchColumn();
if ($html === false || $html === '') {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Esercitazione non trovata.');
}
header_remove('Cache-Control');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: private, no-store');
header("Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups; default-src 'none'; "
    . "script-src 'unsafe-inline' 'unsafe-eval' https:; style-src 'unsafe-inline' https:; img-src data: blob: https:; "
    . "font-src data: https:; media-src data: blob: https:; connect-src https:; frame-ancestors 'self'");
echo $html;
