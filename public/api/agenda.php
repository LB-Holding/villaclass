<?php
/**
 * Agenda VillaClass sul server: compiti, voti e impostazioni dell'utente collegato.
 * Lo stato è un unico documento JSON per utente (tabella agenda_state), con numero di revisione
 * per non sovrascrivere modifiche fatte nel frattempo da un altro dispositivo.
 *
 * POST {action:"load"}                       → {state|null, revision}
 * POST {action:"save", state, revision}      → {ok, revision}   |  409 {error:"conflict", state, revision}
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

const MAX_STATE_BYTES = 512 * 1024;

$uid = requireUser();
$in  = input();

function loadState(int $uid): array
{
    $st = db()->prepare('SELECT data, revision FROM agenda_state WHERE user_id = ?');
    $st->execute([$uid]);
    $row = $st->fetch();
    if (!$row) {
        return ['state' => null, 'revision' => 0];
    }
    return ['state' => json_decode($row['data'], true), 'revision' => (int)$row['revision']];
}

/** Controllo minimo della struttura: tiene solo i campi conosciuti. */
function cleanState(mixed $s): array
{
    if (!is_array($s) || !is_array($s['tasks'] ?? null) || !is_array($s['grades'] ?? null)) {
        fail('Dati agenda non validi');
    }
    $clean = [
        'language' => in_array($s['language'] ?? 'it', ['it', 'de', 'en'], true) ? $s['language'] : 'it',
        'opening'  => ($s['opening'] ?? true) !== false,
        'tasks'    => array_values(array_filter($s['tasks'], 'is_array')),
        'grades'   => array_values(array_filter($s['grades'], 'is_array')),
    ];
    if (is_array($s['classroomTasks'] ?? null)) {
        $clean['classroomTasks'] = array_values(array_filter($s['classroomTasks'], 'is_array'));
    }
    if (count($clean['tasks']) > 2000 || count($clean['grades']) > 2000) {
        fail('Troppi elementi nell\'agenda');
    }
    return $clean;
}

switch ($in['action'] ?? '') {
    case 'load':
        out(loadState($uid));

    case 'save':
        $state = cleanState($in['state'] ?? null);
        $json  = json_encode($state, JSON_UNESCAPED_UNICODE);
        if ($json === false || strlen($json) > MAX_STATE_BYTES) {
            fail('Agenda troppo grande', 413);
        }
        $rev = (int)($in['revision'] ?? 0);

        if ($rev === 0) {
            // Primo salvataggio: crea la riga solo se non esiste ancora
            $st = db()->prepare('INSERT IGNORE INTO agenda_state (user_id, data, revision) VALUES (?, ?, 1)');
            $st->execute([$uid, $json]);
            $ok = $st->rowCount() === 1;
        } else {
            $st = db()->prepare('UPDATE agenda_state SET data = ?, revision = revision + 1 WHERE user_id = ? AND revision = ?');
            $st->execute([$json, $uid, $rev]);
            $ok = $st->rowCount() === 1;
        }
        if (!$ok) {
            out(['error' => 'conflict'] + loadState($uid), 409);
        }
        out(['ok' => true, 'revision' => $rev + 1]);

    default:
        fail('Azione sconosciuta');
}
