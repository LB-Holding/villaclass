<?php
/**
 * Esercitazioni dei docenti: file HTML autonomi (es. «Listening INVALSI») importati dallo studente.
 * Vengono mostrati SOLO tramite resource_view.php, in un riquadro isolato (CSP sandbox): non possono
 * leggere cookie o dati di VillaClass.
 *
 * POST {action:"list"}                         → {items:[{id,title,subject,size,created_at}]}
 * POST {action:"add", title, subject, html}    → {ok, id}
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
}
ensureResourcesTable();

switch ($in['action'] ?? '') {
    case 'list':
        $st = db()->prepare('SELECT id, title, subject, LENGTH(html) AS size, created_at FROM resources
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
