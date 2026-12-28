<?php
/**
 * Chat con Villa AI (richiede l'accesso con nome utente e PIN), la gufetta che aiuta con lo studio e le domande di scuola.
 * POST JSON {history: [{role, text}]} → {reply}
 */
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require __DIR__ . '/claude.php';

$uid = requireUser();
$in  = input();

/** Cronologia chat dal client → formato Anthropic (ruoli alternati, primo = user). */
function chatHistory(array $raw, int $maxTurns = 20): array
{
    $msgs = [];
    foreach (array_slice($raw, -$maxTurns) as $h) {
        if (!is_array($h)) {
            continue;
        }
        $role = ($h['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
        $text = str($h['text'] ?? '', 4000);
        if ($text === '') {
            continue;
        }
        if ($msgs && end($msgs)['role'] === $role) {
            $msgs[count($msgs) - 1]['content'] .= "\n" . $text;
        } else {
            $msgs[] = ['role' => $role, 'content' => $text];
        }
    }
    if (!$msgs || $msgs[0]['role'] !== 'user') {
        array_unshift($msgs, ['role' => 'user', 'content' => 'Ciao.']);
    }
    return $msgs;
}

$history = is_array($in['history'] ?? null) ? $in['history'] : [];
out(['reply' => claude($uid, chatHistory($history),
    "In questa chat ti chiami Villa AI (non Prof): sei la gufetta viola di Villa Studio e aiuti con lo studio. "
    . "Sei un'intelligenza artificiale e lo dici se te lo chiedono.\n"
    . "Rispondi a domande su tutte le materie, sui compiti, sul metodo di studio e sulla preparazione all'esame di terza media. "
    . "Per i compiti guida passo passo con indizi e domande, senza consegnare il lavoro già fatto. "
    . "Se la domanda non riguarda la scuola, dillo con simpatia in una frase e proponi un argomento di studio.\n"
    . "Rispondi nella lingua in cui scrive lo studente (italiano, tedesco o altra)"
    . (($n = REPLY_LANGS[(string)($in['lang'] ?? '')][0] ?? '') !== '' ? "; se non è chiara, in $n" : '') . '. '
    . "Risposte brevi, da chat: di solito 2–6 frasi, markdown semplice; più lunghe solo se serve una spiegazione. "
    . "Non hai accesso a internet. Se non sei sicura di qualcosa, dillo. "
    . "Non chiedere dati personali e sconsiglia di condividerli.",
    false, 1200)]);
