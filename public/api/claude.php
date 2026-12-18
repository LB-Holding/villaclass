<?php
/**
 * Client minimale per l'API Anthropic Messages + limiti d'uso.
 */
declare(strict_types=1);

/** Regole fisse valide per OGNI chiamata: uso scolastico, utente minorenne. */
const SAFETY_RULES = <<<TXT
Sei "Prof", un tutor scolastico per uno studente di 14 anni che frequenta la terza media in Italia
e si prepara all'Esame di Stato conclusivo del primo ciclo. Lo studente sta ancora imparando l'italiano:
usa frasi chiare, lessico adatto all'età, spiega le parole difficili.
Regole vincolanti:
%SCOPE%
- Niente contenuti inadatti a un minore. Non chiedere mai dati personali.
- Non fare i compiti al posto dello studente: guida, spiega, correggi.
- Sii incoraggiante ma onesto nelle valutazioni. Voti in decimi come nella scuola italiana (4–10).
- Formule e calcoli: MAI LaTeX, MAI simboli $ o comandi come \\frac, \\times, \\sqrt. Scrivi in testo semplice leggibile: frazioni come 2/3, moltiplicazione ×, divisione :, potenze con ² ³ o ^, radice √, es. "2/3 × 4/5 = 8/15".
- Se lo studente esprime disagio o problemi personali seri, rispondi con gentilezza e suggerisci di parlarne con un genitore o un insegnante.
TXT;

/** Ambito consentito: solo scuola e studio (il Laboratorio è stato tolto in VillaClass). */
const SCOPES = [
    'school' => "- Parla solo di argomenti scolastici e di studio. Se lo studente chiede altro, riporta gentilmente la conversazione allo studio.",
];

/** Controlla e incrementa il contatore giornaliero. */
function checkQuota(int $uid): void
{
    global $CFG;
    $pdo = db();
    $pdo->prepare('INSERT INTO usage_daily (user_id, day, calls) VALUES (?, CURDATE(), 0)
                   ON DUPLICATE KEY UPDATE calls = calls')->execute([$uid]);
    $st = $pdo->prepare('SELECT calls FROM usage_daily WHERE user_id = ? AND day = CURDATE()');
    $st->execute([$uid]);
    if ((int)$st->fetchColumn() >= (int)$CFG['daily_ai_calls']) {
        fail('Limite giornaliero raggiunto. Si riprende domani!', 429);
    }
}

function addUsage(int $uid, int $inTok, int $outTok): void
{
    db()->prepare('UPDATE usage_daily SET calls = calls + 1, input_tokens = input_tokens + ?, output_tokens = output_tokens + ?
                   WHERE user_id = ? AND day = CURDATE()')->execute([$inTok, $outTok, $uid]);
}

/**
 * Chiamata all'API.
 * @param array  $messages formato Anthropic [{role, content}]
 * @param string $system   istruzioni specifiche del compito (aggiunte a SAFETY_RULES)
 * @param bool   $smart    true = modello più preciso (correzioni)
 */
function claude(int $uid, array $messages, string $system, bool $smart = false, ?int $maxTokens = null, string $scope = 'school'): string
{
    global $CFG;
    checkQuota($uid);
    if (!str_starts_with((string)($CFG['anthropic_key'] ?? ''), 'sk-')) {
        fail('Chiave API mancante in api/config.php', 503);
    }

    $payload = [
        'model'      => $smart ? $CFG['model_smart'] : $CFG['model_fast'],
        'max_tokens' => $maxTokens ?? (int)$CFG['max_tokens'],
        'system'     => str_replace('%SCOPE%', SCOPES[$scope] ?? SCOPES['school'], SAFETY_RULES) . "\n\n" . $system,
        'messages'   => $messages,
    ];

    $ch = curl_init($CFG['anthropic_url'] ?? 'https://api.anthropic.com/v1/messages');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 90,
        CURLOPT_HTTPHEADER     => [
            'content-type: application/json',
            'x-api-key: ' . $CFG['anthropic_key'],
            'anthropic-version: 2023-06-01',
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE),
    ]);
    $res  = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);

    if ($res === false) {
        error_log("Claude API curl error: $err");
        fail('Servizio AI non raggiungibile', 502);
    }
    $data = json_decode($res, true);
    if ($code !== 200 || !isset($data['content'])) {
        error_log("Claude API $code: $res");
        fail('Errore del servizio AI (' . $code . ')', 502);
    }

    addUsage($uid, (int)($data['usage']['input_tokens'] ?? 0), (int)($data['usage']['output_tokens'] ?? 0));

    $text = '';
    $truncated = ($data['stop_reason'] ?? '') === 'max_tokens';
    foreach ($data['content'] as $block) {
        if (($block['type'] ?? '') === 'text') {
            $text .= $block['text'];
        }
    }
    $text = trim($text);
    if ($truncated && !str_contains($system, 'ESCLUSIVAMENTE con un oggetto JSON')) {
        // Testo interrotto per lunghezza: lo dice chiaramente invece di lasciare un elenco a metà
        $text = preg_replace('/\n\s*\d+\.\s*$/', '', $text) . "\n\n_(La risposta è stata interrotta perché troppo lunga: scrivi «continua» per il resto.)_";
    }
    return $text;
}

/** Come claude(), ma pretende e decodifica un oggetto JSON. */
function claudeJson(int $uid, array $messages, string $system, bool $smart = false, ?int $maxTokens = null, string $scope = 'school'): array
{
    $system .= "\n\nRispondi ESCLUSIVAMENTE con un oggetto JSON valido, senza testo prima o dopo e senza blocchi ```.";
    $txt = claude($uid, $messages, $system, $smart, $maxTokens, $scope);
    // Tolleranza: estrae il primo oggetto JSON se il modello aggiunge testo
    $start = strpos($txt, '{');
    $end   = strrpos($txt, '}');
    if ($start === false || $end === false) {
        fail('Risposta AI non valida, riprova', 502);
    }
    $json = json_decode(substr($txt, $start, $end - $start + 1), true);
    if (!is_array($json)) {
        fail('Risposta AI non valida, riprova', 502);
    }
    return $json;
}
