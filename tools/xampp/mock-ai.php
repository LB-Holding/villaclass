<?php
/**
 * Simulatore dell'API Anthropic per le prove in XAMPP: risposte finte, nessun costo.
 * Usato quando in installa.php la chiave API resta vuota.
 */
declare(strict_types=1);
if (!in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) { http_response_code(403); exit; }

$in  = json_decode((string)file_get_contents('php://input'), true) ?: [];
$sys = (string)($in['system'] ?? '');
$last = end($in['messages']);
$q = is_string($last['content'] ?? null) ? mb_substr($last['content'], 0, 80) : '(file)';

$mc = ['type' => 'mc', 'q' => 'Quanto fa 3/4 + 1/4?', 'options' => ['1', '1/2', '4/8', '3/16'], 'answer' => 0, 'explain' => 'Stesso denominatore: 3+1 = 4 quarti = 1.'];
$open = ['type' => 'open', 'q' => 'Spiega con parole tue che cos\'è una frazione.', 'model_answer' => 'Una parte di un intero diviso in parti uguali.'];

if (str_contains($sys, 'ESCLUSIVAMENTE con un oggetto JSON')) {
    if (str_contains($sys, 'leggere uno screenshot')) {
        $obj = ['tasks' => [['title' => '[Simulazione] Tastiera: libro A a pag.242', 'date' => date('Y-m-d', strtotime('+3 days')), 'subject' => 'Musica'],
                            ['title' => '[Simulazione] Esercizi pag. 45', 'date' => '', 'subject' => 'Matematica']],
                'grades' => [['subject' => 'Storia', 'grade' => 8]]];
    } elseif (str_contains($sys, 'Modalità ESERCITATI')) {
        $obj = ['questions' => [$mc, $open, $mc]];
    } elseif (str_contains($sys, 'Valuta la risposta dello studente')) {
        $obj = ['score' => 7, 'correct' => true, 'feedback' => '[Simulazione] Risposta abbastanza corretta.'];
    } elseif (str_contains($sys, 'Modalità ESAME SCRITTO')) {
        $obj = ['title' => '[Simulazione] Verifica', 'instructions' => 'Rispondi a tutte le domande.', 'text' => '', 'questions' => [$mc, $open]];
    } elseif (str_contains($sys, 'commissario che corregge')) {
        $obj = ['grade' => 7.5, 'per_question' => [['score' => 10, 'feedback' => 'Giusto.'], ['score' => 6, 'feedback' => 'Da approfondire.']],
                'strengths' => ['Chiarezza'], 'improve' => ['Più esempi'], 'comment' => '[Simulazione] Buona prova.'];
    } elseif (str_contains($sys, 'Modalità ESAME ORALE')) {
        $turns = count(array_filter($in['messages'], fn($m) => ($m['role'] ?? '') === 'user'));
        $obj = ['reply' => $turns >= 3 ? '[Simulazione] Grazie, il colloquio è concluso.' : '[Simulazione] Domanda ' . ($turns + 1) . ': parlami del tuo percorso.', 'done' => $turns >= 3];
    } elseif (str_contains($sys, 'colloquio orale')) {
        $obj = ['grade' => 8, 'criteria' => ['conoscenze' => 8, 'collegamenti' => 7, 'esposizione' => 8, 'autonomia' => 8],
                'strengths' => ['Esposizione'], 'improve' => ['Collegamenti'], 'comment' => '[Simulazione] Colloquio positivo.'];
    } else {
        $obj = ['ok' => true];
    }
    $text = json_encode($obj, JSON_UNESCAPED_UNICODE);
} elseif (str_contains($sys, 'Villa AI')) {
    $text = "[Simulazione Villa AI] Hai scritto: «{$q}». Con la chiave API vera qui risponde la gufetta.";
} else {
    $text = "[Simulazione] Spiegazione di prova.\n\n**Da ricordare**\n- primo punto\n- secondo punto\n\nDomanda: «{$q}»";
}
// Mostra che la lingua scelta arriva all'AI (il testo simulato resta in italiano)
if (preg_match("/usa l'app in (\\w+)/", $sys, $m)) {
    $text = str_replace('[Simulazione', "[Simulazione in {$m[1]}", $text);
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['content' => [['type' => 'text', 'text' => $text]], 'usage' => ['input_tokens' => 1, 'output_tokens' => 1]], JSON_UNESCAPED_UNICODE);
