<?php
/**
 * Esercitazioni dei docenti: file HTML autonomi (es. «Listening INVALSI») importati dallo studente.
 * Vengono mostrati SOLO tramite resource_view.php, in un riquadro isolato (CSP sandbox): non possono
 * leggere cookie o dati di VillaClass.
 *
 * POST {action:"list"}                         → {items:[{id,title,subject,size,created_at}]}
 * POST {action:"add", title, subject, html}    → {ok, id}
 * POST {action:"add_url", url, subject, title?} → {ok, id, kind:"html"|"link", note?}
 *      Scarica la pagina se è un file HTML pubblico; altrimenti (es. link claude.ai, che richiede l'accesso
 *      dell'utente) salva il collegamento, che si apre in una nuova scheda.
 * POST {action:"rename", id, title, subject}   → {ok}
 * POST {action:"delete", id}                   → {ok}
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

const MAX_RESOURCE_BYTES = 5 * 1024 * 1024;

$uid = requireUser();
$in  = input();

/** La tabella si crea da sola al primo uso (nessuna migrazione manuale necessaria). */
function ensureResourcesTable(): void
{
    db()->exec('CREATE TABLE IF NOT EXISTS resources (
        id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id     INT UNSIGNED NOT NULL,
        subject     VARCHAR(50)  NOT NULL DEFAULT \'\',
        title       VARCHAR(150) NOT NULL,
        html        MEDIUMTEXT   NOT NULL,
        created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_user (user_id),
        CONSTRAINT fk_res_html_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    // Colonna aggiunta dopo: collegamenti esterni (url) al posto del file
    $col = db()->query("SHOW COLUMNS FROM resources LIKE 'url'")->fetch();
    if (!$col) {
        db()->exec("ALTER TABLE resources ADD COLUMN url VARCHAR(500) NOT NULL DEFAULT '' AFTER title");
    }
}
ensureResourcesTable();

/** Host pubblico? Blocca indirizzi locali/privati (il server non deve poter leggere la rete interna). */
function publicIp(string $host): ?string
{
    $ip = filter_var($host, FILTER_VALIDATE_IP) ? $host : gethostbyname($host);
    if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
        return null;
    }
    return $ip;
}

/** Link di condivisione noti → link di download diretto. */
function directUrl(string $url): string
{
    if (preg_match('~drive\.google\.com/(?:file/d/|open\?id=|uc\?.*id=)([\w-]{10,})~', $url, $m)) {
        return 'https://drive.google.com/uc?export=download&id=' . $m[1];
    }
    if (preg_match('~^https://(www\.)?dropbox\.com/~', $url)) {
        return preg_replace('~([?&])dl=0~', '$1dl=1', $url) . (str_contains($url, 'dl=') ? '' : (str_contains($url, '?') ? '&dl=1' : '?dl=1'));
    }
    if (preg_match('~^https://github\.com/([^/]+/[^/]+)/blob/(.+)$~', $url, $m)) {
        return 'https://raw.githubusercontent.com/' . $m[1] . '/' . $m[2];
    }
    return $url;
}

/** Scarica un file HTML pubblico (max 5 MB, max 4 reindirizzamenti, solo http/https su host pubblici). */
function fetchHtml(string $url): ?string
{
    for ($hop = 0; $hop < 5; $hop++) {
        $p = parse_url($url);
        $scheme = strtolower($p['scheme'] ?? '');
        $host = $p['host'] ?? '';
        if (!in_array($scheme, ['http', 'https'], true) || $host === '' || isset($p['user'])) {
            return null;
        }
        $port = (int)($p['port'] ?? ($scheme === 'https' ? 443 : 80));
        if (!in_array($port, [80, 443], true) || !($ip = publicIp($host))) {
            return null;
        }
        $body = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RESOLVE        => ["$host:$port:$ip"],
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT        => 20,
            CURLOPT_USERAGENT      => 'VillaClass/1.0 (import esercitazioni)',
            CURLOPT_HTTPHEADER     => ['Accept: text/html,application/xhtml+xml,*/*;q=0.5'],
            CURLOPT_WRITEFUNCTION  => function ($ch, $chunk) use (&$body) {
                $body .= $chunk;
                return strlen($body) > MAX_RESOURCE_BYTES ? 0 : strlen($chunk);
            },
        ]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $next = (string)curl_getinfo($ch, CURLINFO_REDIRECT_URL);
        curl_close($ch);
        if ($code >= 300 && $code < 400 && $next !== '') {
            $url = $next;
            continue;
        }
        if ($code !== 200 || strlen($body) > MAX_RESOURCE_BYTES) {
            return null;
        }
        return $body;
    }
    return null;
}

/** È un file HTML autonomo con contenuto vero (non una pagina di accesso o un'app vuota)? */
function looksLikeExercise(string $html): bool
{
    if (!preg_match('~<(html|!doctype|body)~i', $html)) {
        return false;
    }
    $text = trim(preg_replace('~\s+~', ' ', strip_tags(preg_replace('~<(script|style)\b.*?</\1>~is', ' ', $html))));
    return mb_strlen($text) >= 200 || substr_count(strtolower($html), '<script') > 0 && strlen($html) > 20000;
}

switch ($in['action'] ?? '') {
    case 'list':
        $st = db()->prepare('SELECT id, title, subject, url, LENGTH(html) AS size, created_at FROM resources
                             WHERE user_id = ? ORDER BY subject, created_at DESC');
        $st->execute([$uid]);
        out(['items' => $st->fetchAll()]);

    case 'add':
        $html = (string)($in['html'] ?? '');
        if ($html === '' || stripos($html, '<html') === false && stripos($html, '<!doctype') === false && stripos($html, '<body') === false) {
            fail('Carica un file HTML (esercitazione del docente)');
        }
        if (strlen($html) > MAX_RESOURCE_BYTES) {
            fail('File troppo grande (max 5 MB)', 413);
        }
        $title = str($in['title'] ?? '', 150) ?: 'Esercitazione';
        $subject = str($in['subject'] ?? '', 50);
        $st = db()->prepare('SELECT COUNT(*) FROM resources WHERE user_id = ?');
        $st->execute([$uid]);
        if ((int)$st->fetchColumn() >= 200) {
            fail('Troppe esercitazioni salvate: eliminane qualcuna');
        }
        db()->prepare('INSERT INTO resources (user_id, subject, title, html) VALUES (?, ?, ?, ?)')
            ->execute([$uid, $subject, $title, $html]);
        out(['ok' => true, 'id' => (int)db()->lastInsertId()]);

    case 'add_url':
        $url = trim((string)($in['url'] ?? ''));
        if (!preg_match('~^https?://~i', $url) || strlen($url) > 500 || !filter_var($url, FILTER_VALIDATE_URL)) {
            fail('Inserisci un link completo (https://…)');
        }
        $subject = str($in['subject'] ?? '', 50);
        $st = db()->prepare('SELECT COUNT(*) FROM resources WHERE user_id = ?');
        $st->execute([$uid]);
        if ((int)$st->fetchColumn() >= 200) {
            fail('Troppe esercitazioni salvate: eliminane qualcuna');
        }
        $host = strtolower((string)parse_url($url, PHP_URL_HOST));
        // Gli artifact di claude.ai si vedono solo con l'accesso dell'utente: il server non può scaricarli.
        $html = preg_match('~(^|\.)claude\.ai$~', $host) ? null : fetchHtml(directUrl($url));
        if ($html !== null && looksLikeExercise($html)) {
            if (!mb_check_encoding($html, 'UTF-8')) {
                $html = mb_convert_encoding($html, 'UTF-8', 'ISO-8859-1');
            }
            // Nome del file dal link (es. …/Listening_INVALSI.html); se manca, il titolo della pagina
            $file = rawurldecode(basename((string)parse_url($url, PHP_URL_PATH)));
            preg_match('~<title[^>]*>([^<]{1,150})</title>~i', $html, $m);
            $title = str($in['title'] ?? '', 150)
                ?: (preg_match('~\.html?$~i', $file) ? preg_replace('~\.html?$~i', '', $file) : '')
                ?: (isset($m[1]) ? trim(html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8')) : '') ?: $host;
            db()->prepare('INSERT INTO resources (user_id, subject, title, url, html) VALUES (?, ?, ?, ?, ?)')
                ->execute([$uid, $subject, mb_substr($title, 0, 150), $url, $html]);
            out(['ok' => true, 'id' => (int)db()->lastInsertId(), 'kind' => 'html']);
        }
        $title = str($in['title'] ?? '', 150) ?: (str_contains($host, 'claude.ai') ? 'Artifact del docente' : $host);
        db()->prepare('INSERT INTO resources (user_id, subject, title, url, html) VALUES (?, ?, ?, ?, \'\')')
            ->execute([$uid, $subject, $title, $url]);
        out(['ok' => true, 'id' => (int)db()->lastInsertId(), 'kind' => 'link',
             'note' => str_contains($host, 'claude.ai')
                ? 'Gli artifact di claude.ai si aprono solo con l\'accesso a Claude: salvato come collegamento. Per usarlo anche con Villa AI scarica il file HTML dall\'artifact e importalo.'
                : 'La pagina non si può scaricare come file: salvata come collegamento (si apre in una nuova scheda).']);

    case 'rename':
        db()->prepare('UPDATE resources SET title = ?, subject = ? WHERE id = ? AND user_id = ?')
            ->execute([str($in['title'] ?? '', 150) ?: 'Esercitazione', str($in['subject'] ?? '', 50), (int)($in['id'] ?? 0), $uid]);
        out(['ok' => true]);

    case 'delete':
        db()->prepare('DELETE FROM resources WHERE id = ? AND user_id = ?')->execute([(int)($in['id'] ?? 0), $uid]);
        out(['ok' => true]);

    default:
        fail('Azione sconosciuta');
}
