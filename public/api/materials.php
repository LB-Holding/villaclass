<?php
/**
 * Materiale di studio caricato dallo studente (testo, foto, PDF).
 * Le foto/PDF vengono trascritte dall'AI in testo e salvate: così le chiamate
 * successive usano solo testo (più economico).
 *
 * POST {action:"list"}
 *      {action:"add_text", subject, title, content}
 *      {action:"add_file", subject, title, mime, data(base64)}
 *      {action:"delete", id}
 */
require __DIR__ . '/bootstrap.php';
require __DIR__ . '/claude.php';

$uid = requireUser();
$in  = input();

const ALLOWED_IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

switch ($in['action'] ?? '') {
    case 'list':
        $st = db()->prepare('SELECT id, subject, title, CHAR_LENGTH(content) AS chars, created_at
                             FROM materials WHERE user_id = ? ORDER BY created_at DESC');
        $st->execute([$uid]);
        out(['items' => $st->fetchAll()]);

    case 'add_text':
        $subject = str($in['subject'] ?? '', 50);
        $title   = str($in['title'] ?? '', 150) ?: 'Appunti';
        $content = str($in['content'] ?? '', 30000);
        if ($subject === '' || mb_strlen($content) < 20) {
            fail('Materia e testo (almeno 20 caratteri) obbligatori');
        }
        saveMaterial($uid, $subject, $title, $content);

    case 'add_file':
        $subject = str($in['subject'] ?? '', 50);
        $title   = str($in['title'] ?? '', 150) ?: 'Foto dal libro';
        $mime    = str($in['mime'] ?? '', 50);
        $b64     = (string)($in['data'] ?? '');
        if ($subject === '' || $b64 === '') {
            fail('Materia e file obbligatori');
        }
        if (strlen($b64) * 0.75 > $CFG['max_upload_mb'] * 1024 * 1024) {
            fail('File troppo grande (max ' . $CFG['max_upload_mb'] . ' MB)');
        }
        if (in_array($mime, ALLOWED_IMG, true)) {
            $block = ['type' => 'image', 'source' => ['type' => 'base64', 'media_type' => $mime, 'data' => $b64]];
        } elseif ($mime === 'application/pdf') {
            $block = ['type' => 'document', 'source' => ['type' => 'base64', 'media_type' => 'application/pdf', 'data' => $b64]];
        } else {
            fail('Formato non supportato (JPG, PNG, WEBP o PDF)');
        }
        $text = claude($uid, [[
            'role'    => 'user',
            'content' => [
                $block,
                ['type' => 'text', 'text' => 'Trascrivi fedelmente il testo di studio contenuto in questo materiale, '
                    . 'mantenendo titoli e paragrafi. Descrivi brevemente eventuali immagini, mappe o tabelle utili allo studio. '
                    . 'Non aggiungere commenti tuoi.'],
            ],
        ]], 'Compito: trascrizione di materiale scolastico.', false, 4000);
        saveMaterial($uid, $subject, $title, $text);

    case 'delete':
        db()->prepare('DELETE FROM materials WHERE id = ? AND user_id = ?')->execute([(int)($in['id'] ?? 0), $uid]);
        out(['ok' => true]);

    default:
        fail('Azione sconosciuta');
}

function saveMaterial(int $uid, string $subject, string $title, string $content): never
{
    db()->prepare('INSERT INTO materials (user_id, subject, title, content) VALUES (?, ?, ?, ?)')
        ->execute([$uid, $subject, $title, $content]);
    out(['ok' => true, 'id' => (int)db()->lastInsertId(), 'preview' => mb_substr($content, 0, 300)]);
}
