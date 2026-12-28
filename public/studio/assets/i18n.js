/**
 * Villa Studio – traduzioni (it/de/en).
 * La chiave è il testo italiano: 'testo': [tedesco, inglese]. Senza traduzione resta l'italiano.
 * Vale anche per i messaggi d'errore del server (api/*.php), che arrivano in italiano.
 *
 * HTML statico:   <span data-t>Testo</span>, <input data-t-placeholder placeholder="Testo">
 * HTML generato:  tt('Testo') per il testo, ta('title', 'Testo') per gli attributi
 * Così al cambio di lingua in VillaClass si aggiorna tutto senza ricaricare la pagina.
 */
'use strict';

const DICT = {
  // Schede e contesto
  'Lingua dell\'app': ['Sprache der App', 'App language'],
  'Lingua non salvata: riprova.': ['Sprache nicht gespeichert: Versuch es noch einmal.', 'Language not saved: please try again.'],
  'Preparati all\'esame di terza media': ['Bereite dich auf die Abschlussprüfung der Mittelschule vor', 'Prepare for your middle school final exam'],
  'Impara': ['Lernen', 'Learn'],
  'Esercitati': ['Üben', 'Practise'],
  'Esame': ['Prüfung', 'Exam'],
  'Materiale': ['Material', 'Material'],
  'Esercitazioni': ['Arbeitsblätter', 'Worksheets'],
  'Progressi': ['Fortschritt', 'Progress'],
  'Materia': ['Fach', 'Subject'],
  'Argomento': ['Thema', 'Topic'],
  'es. Prima guerra mondiale, i vulcani, il Past Simple…': ['z. B. Erster Weltkrieg, Vulkane, Past Simple…', 'e.g. World War I, volcanoes, the Past Simple…'],
  '— nessuno —': ['— keines —', '— none —'],
  // Materie (il valore salvato resta in italiano)
  'Italiano': ['Italienisch', 'Italian'],
  'Storia': ['Geschichte', 'History'],
  'Geografia': ['Geografie', 'Geography'],
  'Matematica': ['Mathematik', 'Maths'],
  'Scienze': ['Naturwissenschaften', 'Science'],
  'Inglese': ['Englisch', 'English'],
  'Seconda lingua': ['Zweite Fremdsprache', 'Second language'],
  'Tecnologia': ['Technik', 'Technology'],
  'Arte e immagine': ['Kunst', 'Art'],
  'Musica': ['Musik', 'Music'],
  'Educazione civica': ['Politische Bildung', 'Civics'],
  'Colloquio multidisciplinare': ['Fächerübergreifendes Prüfungsgespräch', 'Multidisciplinary oral exam'],
  'Colloquio': ['Prüfungsgespräch', 'Oral exam'],
  'Altro': ['Sonstiges', 'Other'],
  // Impara
  'Fai una domanda o lascia vuoto per la spiegazione…': ['Stell eine Frage oder lass das Feld leer für eine Erklärung…', 'Ask a question, or leave empty for an explanation…'],
  'Detta': ['Diktieren', 'Dictate'],
  'Invia': ['Senden', 'Send'],
  'Nuova spiegazione': ['Neue Erklärung', 'New explanation'],
  'Scrivi un argomento o una domanda': ['Gib ein Thema oder eine Frage ein', 'Enter a topic or a question'],
  'Spiegami: {topic}': ['Erkläre mir: {topic}', 'Explain: {topic}'],
  'il materiale selezionato': ['das ausgewählte Material', 'the selected material'],
  // Esercitati
  'Numero esercizi': ['Anzahl Übungen', 'Number of exercises'],
  'Genera esercizi': ['Übungen erstellen', 'Create exercises'],
  '🔊 Leggi tutti gli esercizi': ['🔊 Alle Übungen vorlesen', '🔊 Read all exercises aloud'],
  'Indica un argomento o scegli un materiale': ['Gib ein Thema an oder wähle ein Material', 'Enter a topic or choose a material'],
  'Leggi la domanda': ['Frage vorlesen', 'Read the question aloud'],
  'Leggi la domanda e le risposte': ['Frage und Antworten vorlesen', 'Read the question and answers aloud'],
  'Scrivi o detta la risposta': ['Schreib oder diktiere deine Antwort', 'Type or dictate your answer'],
  'Controlla': ['Prüfen', 'Check'],
  'Risultato della serie': ['Ergebnis dieser Übungsreihe', 'Result for this set'],
  '✅ Giusto!': ['✅ Richtig!', '✅ Correct!'],
  '❌ Non proprio.': ['❌ Nicht ganz.', '❌ Not quite.'],
  'Scrivi prima una risposta': ['Schreib zuerst eine Antwort', 'Write an answer first'],
  'Risposta di riferimento:': ['Musterantwort:', 'Model answer:'],
  // Esame
  'Simulazione di esame scritto': ['Schriftliche Prüfung simulieren', 'Written exam simulation'],
  'Rispondi alle domande e ottieni un voto.': ['Beantworte die Fragen und erhalte eine Note.', 'Answer the questions and get a grade.'],
  'Tipo di prova': ['Art der Prüfung', 'Type of test'],
  'Verifica sulla materia scelta': ['Test im gewählten Fach', 'Test on the chosen subject'],
  'Prova di italiano': ['Italienischprüfung', 'Italian test'],
  'Prova di matematica': ['Mathematikprüfung', 'Maths test'],
  'Prova di lingua straniera': ['Fremdsprachenprüfung', 'Foreign language test'],
  'Lingua': ['Sprache', 'Language'],
  'inglese': ['Englisch', 'English'],
  'francese': ['Französisch', 'French'],
  'spagnolo': ['Spanisch', 'Spanish'],
  'tedesco': ['Deutsch', 'German'],
  'Tempo (minuti)': ['Zeit (Minuten)', 'Time (minutes)'],
  'Imposta esame scritto': ['Schriftliche Prüfung starten', 'Start written exam'],
  'Simulazione di esame orale': ['Mündliche Prüfung simulieren', 'Oral exam simulation'],
  'Parla con la commissione virtuale e ricevi un voto.': ['Sprich mit der virtuellen Prüfungskommission und erhalte eine Note.', 'Talk to the virtual exam board and get a grade.'],
  'Il tuo percorso / argomento di partenza': ['Dein Ausgangsthema', 'Your starting topic'],
  'es. La libertà: Resistenza, Ungaretti, diritti…': ['z. B. Freiheit: Resistenza, Ungaretti, Rechte…', 'e.g. Freedom: the Resistance, Ungaretti, rights…'],
  'Leggi le domande ad alta voce': ['Fragen vorlesen', 'Read the questions aloud'],
  'Voce': ['Stimme', 'Voice'],
  'Voce predefinita': ['Standardstimme', 'Default voice'],
  '▶ Prova': ['▶ Testen', '▶ Test'],
  '★ = voce naturale. Le più belle sono in Microsoft Edge («Elsa/Isabella/Diego Online (Natural)») e in Chrome («Google italiano»).': ['★ = natürliche Stimme. Die besten gibt es in Microsoft Edge («Katja/Conrad Online (Natural)») und in Chrome («Google Deutsch»).', '★ = natural voice. The best ones are in Microsoft Edge (“Sonia/Ryan Online (Natural)”) and Chrome (“Google UK English”).'],
  'Ciao! Sono la voce del colloquio. Ti farò qualche domanda, rispondi con calma.': ['Hallo! Ich bin die Stimme des Prüfungsgesprächs. Ich stelle dir einige Fragen, antworte ganz in Ruhe.', 'Hello! I am the voice of the oral exam. I will ask you a few questions, so take your time.'],
  'Imposta esame orale': ['Mündliche Prüfung starten', 'Start oral exam'],
  'Per la verifica indica un argomento o un materiale': ['Gib für den Test ein Thema oder ein Material an', 'Enter a topic or material for the test'],
  '🔊 Leggi il testo': ['🔊 Text vorlesen', '🔊 Read the text aloud'],
  '🌐 Traduci il testo': ['🌐 Text übersetzen', '🌐 Translate the text'],
  'Consegna': ['Abgeben', 'Submit'],
  'Annulla': ['Abbrechen', 'Cancel'],
  'Tempo scaduto: consegna automatica': ['Zeit abgelaufen: automatische Abgabe', 'Time is up: submitting automatically'],
  'Punti di forza': ['Stärken', 'Strengths'],
  'Da migliorare': ['Das kannst du verbessern', 'To improve'],
  'Nuova simulazione': ['Neue Simulation', 'New simulation'],
  '🗣️ Colloquio orale': ['🗣️ Mündliche Prüfung', '🗣️ Oral exam'],
  'Premi il microfono, rispondi, poi premi di nuovo per fermare.': ['Drücke auf das Mikrofon, antworte und drücke dann erneut, um zu stoppen.', 'Press the microphone, answer, then press again to stop.'],
  'La tua risposta (puoi correggerla prima di inviare)': ['Deine Antwort (du kannst sie vor dem Senden korrigieren)', 'Your answer (you can correct it before sending)'],
  'Invia risposta': ['Antwort senden', 'Send answer'],
  'Termina e valuta': ['Beenden und bewerten', 'Finish and grade'],
  'Il colloquio è concluso: premi «Termina e valuta».': ['Das Gespräch ist beendet: Drücke «Beenden und bewerten».', 'The oral exam is over: press “Finish and grade”.'],
  'Rispondi prima a voce o per iscritto': ['Antworte zuerst mündlich oder schriftlich', 'Answer first, by voice or in writing'],
  'Rispondi ad almeno due domande prima della valutazione': ['Beantworte mindestens zwei Fragen vor der Bewertung', 'Answer at least two questions before being graded'],
  'conoscenze': ['Wissen', 'Knowledge'],
  'collegamenti': ['Verknüpfungen', 'Connections'],
  'esposizione': ['Ausdruck', 'Presentation'],
  'autonomia': ['Selbstständigkeit', 'Independence'],
  'Voto {n}.': ['Note {n}.', 'Grade {n}.'],
  // Materiale
  'Aggiungi materiale per la materia selezionata': ['Material für das gewählte Fach hinzufügen', 'Add material for the selected subject'],
  'Titolo': ['Titel', 'Title'],
  'es. Storia pag. 120-125': ['z. B. Geschichte S. 120–125', 'e.g. History pp. 120–125'],
  'Foto del libro o PDF': ['Foto aus dem Buch oder PDF', 'Photo of the book or PDF'],
  '…oppure incolla il testo:': ['…oder füge den Text ein:', '…or paste the text:'],
  'Incolla qui appunti o testo': ['Notizen oder Text hier einfügen', 'Paste notes or text here'],
  'Salva materiale': ['Material speichern', 'Save material'],
  'Il tuo materiale': ['Dein Material', 'Your material'],
  'Esercitazioni del docente': ['Arbeitsblätter der Lehrkraft', 'Teacher worksheets'],
  '{n} caratteri': ['{n} Zeichen', '{n} characters'],
  'Elimina': ['Löschen', 'Delete'],
  'Eliminare questo materiale?': ['Dieses Material löschen?', 'Delete this material?'],
  'Immagine non leggibile': ['Bild nicht lesbar', 'The image can’t be read'],
  'Lettura del materiale in corso…': ['Material wird gelesen…', 'Reading the material…'],
  'Scegli una foto/PDF o incolla del testo': ['Wähle ein Foto/PDF oder füge Text ein', 'Choose a photo/PDF or paste some text'],
  '✅ Salvato. Anteprima: {text}…': ['✅ Gespeichert. Vorschau: {text}…', '✅ Saved. Preview: {text}…'],
  // Esercitazioni
  'Importa un\'esercitazione del docente': ['Arbeitsblatt der Lehrkraft importieren', 'Import a teacher worksheet'],
  'File HTML preparati dai docenti (es. «Listening INVALSI»). Si aprono qui, in un riquadro protetto.': ['Von Lehrkräften erstellte HTML-Dateien (z. B. «Listening INVALSI»). Sie öffnen sich hier in einem geschützten Bereich.', 'HTML files made by teachers (e.g. “Listening INVALSI”). They open here in a protected frame.'],
  'File HTML': ['HTML-Datei', 'HTML file'],
  'Importa': ['Importieren', 'Import'],
  'oppure incolla un link': ['oder füge einen Link ein', 'or paste a link'],
  'https://… (pagina o file HTML del docente, Google Drive, claude.ai)': ['https://… (Seite oder HTML-Datei der Lehrkraft, Google Drive, claude.ai)', 'https://… (teacher’s page or HTML file, Google Drive, claude.ai)'],
  'Aggiungi da link': ['Per Link hinzufügen', 'Add from link'],
  'Mostra': ['Anzeigen', 'Show'],
  'Tutte le materie': ['Alle Fächer', 'All subjects'],
  '🌐 Traduci': ['🌐 Übersetzen', '🌐 Translate'],
  'Apri in una nuova scheda': ['In neuem Tab öffnen', 'Open in a new tab'],
  'Chiudi': ['Schließen', 'Close'],
  'Esercitazione': ['Arbeitsblatt', 'Worksheet'],
  'Nessuna esercitazione per questa materia.': ['Keine Arbeitsblätter für dieses Fach.', 'No worksheets for this subject.'],
  'Ancora nessuna esercitazione: importa il primo file HTML del docente.': ['Noch keine Arbeitsblätter: Importiere die erste HTML-Datei der Lehrkraft.', 'No worksheets yet: import the first HTML file from your teacher.'],
  '🔗 collegamento, si apre in una nuova scheda': ['🔗 Link, öffnet sich in einem neuen Tab', '🔗 link, opens in a new tab'],
  'Apri': ['Öffnen', 'Open'],
  'Chiedi a Villa AI': ['Villa AI fragen', 'Ask Villa AI'],
  'Rinomina': ['Umbenennen', 'Rename'],
  'Nuovo titolo': ['Neuer Titel', 'New title'],
  'Eliminare questa esercitazione?': ['Dieses Arbeitsblatt löschen?', 'Delete this worksheet?'],
  'Scegli uno o più file HTML': ['Wähle eine oder mehrere HTML-Dateien', 'Choose one or more HTML files'],
  '{name}: troppo grande (max 5 MB)': ['{name}: zu groß (max. 5 MB)', '{name}: too large (max 5 MB)'],
  'Esercitazioni importate: {n}': ['Importierte Arbeitsblätter: {n}', 'Worksheets imported: {n}'],
  'Incolla un link completo (https://…)': ['Füge einen vollständigen Link ein (https://…)', 'Paste a complete link (https://…)'],
  'Scaricamento in corso…': ['Wird heruntergeladen…', 'Downloading…'],
  'Esercitazione scaricata e importata.': ['Arbeitsblatt heruntergeladen und importiert.', 'Worksheet downloaded and imported.'],
  'Salvata come collegamento.': ['Als Link gespeichert.', 'Saved as a link.'],
  // Progressi
  '⏱️ Scritto': ['⏱️ Schriftlich', '⏱️ Written'],
  '🗣️ Orale': ['🗣️ Mündlich', '🗣️ Oral'],
  '✏️ Esercizi': ['✏️ Übungen', '✏️ Exercises'],
  'Caricamento…': ['Wird geladen…', 'Loading…'],
  'Ancora nessun risultato. Inizia con un esercizio!': ['Noch keine Ergebnisse. Fang mit einer Übung an!', 'No results yet. Start with an exercise!'],
  'Media per materia': ['Durchschnitt pro Fach', 'Average by subject'],
  'Le materie in cima sono quelle su cui conviene lavorare di più.': ['An den obersten Fächern solltest du am meisten arbeiten.', 'The subjects at the top are the ones to work on most.'],
  'Ultime attività': ['Letzte Aktivitäten', 'Recent activity'],
  // Villa AI
  'Apri la chat con Villa AI': ['Chat mit Villa AI öffnen', 'Open the chat with Villa AI'],
  'Chat con Villa AI': ['Chat mit Villa AI', 'Chat with Villa AI'],
  'Nuova chat': ['Neuer Chat', 'New chat'],
  'Chiudi la chat': ['Chat schließen', 'Close the chat'],
  'Scrivi a Villa AI…': ['Schreib Villa AI…', 'Message Villa AI…'],
  'Il tuo messaggio': ['Deine Nachricht', 'Your message'],
  'Ciao, sono Villa AI! Ti aiuto con lo studio: fammi una domanda su qualsiasi materia.': ['Hallo, ich bin Villa AI! Ich helfe dir beim Lernen: Stell mir eine Frage zu einem beliebigen Fach.', 'Hi, I’m Villa AI! I help you study: ask me a question about any subject.'],
  'Spiegami le frazioni con un esempio': ['Erkläre mir Brüche mit einem Beispiel', 'Explain fractions with an example'],
  'Aiutami a ripassare storia': ['Hilf mir, Geschichte zu wiederholen', 'Help me revise history'],
  'Come mi preparo per l\'orale?': ['Wie bereite ich mich auf die mündliche Prüfung vor?', 'How do I prepare for the oral exam?'],
  'Villa AI sta scrivendo…': ['Villa AI schreibt…', 'Villa AI is typing…'],
  // Traduttore
  'Traduci': ['Übersetzen', 'Translate'],
  'Testo da tradurre (puoi incollarlo o modificarlo)': ['Zu übersetzender Text (du kannst ihn einfügen oder ändern)', 'Text to translate (you can paste or edit it)'],
  'Ascolta il testo originale': ['Originaltext anhören', 'Listen to the original text'],
  '🔊 Originale': ['🔊 Original', '🔊 Original'],
  'Traduci nella lingua dell\'app': ['In die Sprache der App übersetzen', 'Translate into the app language'],
  'Scrivi o incolla il testo da tradurre': ['Schreib oder füge den Text zum Übersetzen ein', 'Type or paste the text to translate'],
  'Traduzione in corso…': ['Wird übersetzt…', 'Translating…'],
  // Lettore e microfono
  'Leggi ad alta voce': ['Vorlesen', 'Read aloud'],
  'Lettura ad alta voce': ['Vorlesen', 'Reading aloud'],
  'Dall\'inizio': ['Von vorn', 'From the start'],
  'Frase precedente': ['Vorheriger Satz', 'Previous sentence'],
  'Pausa': ['Pause', 'Pause'],
  'Riprendi': ['Fortsetzen', 'Resume'],
  'Pausa / riprendi': ['Pause / fortsetzen', 'Pause / resume'],
  'Ripeti la frase': ['Satz wiederholen', 'Repeat the sentence'],
  'Frase successiva': ['Nächster Satz', 'Next sentence'],
  'Velocità': ['Geschwindigkeit', 'Speed'],
  'Ferma e chiudi': ['Stoppen und schließen', 'Stop and close'],
  'La lettura ad alta voce non è supportata da questo browser.': ['Dieser Browser unterstützt das Vorlesen nicht.', 'This browser doesn’t support reading aloud.'],
  'Dettatura non supportata da questo browser: usa Chrome o Safari, oppure scrivi.': ['Dieser Browser unterstützt kein Diktieren: Nutze Chrome oder Safari oder tippe.', 'This browser doesn’t support dictation: use Chrome or Safari, or type.'],
  'Microfono bloccato: clicca il lucchetto accanto all\'indirizzo → Microfono → Consenti, poi ricarica la pagina.': ['Mikrofon blockiert: Klicke auf das Schloss neben der Adresse → Mikrofon → Zulassen und lade die Seite neu.', 'Microphone blocked: click the padlock next to the address → Microphone → Allow, then reload the page.'],
  'Dettatura non consentita in questo browser/riquadro: prova «Apri in una nuova scheda» oppure Chrome.': ['Diktieren ist in diesem Browser/Fenster nicht erlaubt: Versuche «In neuem Tab öffnen» oder Chrome.', 'Dictation isn’t allowed in this browser/frame: try “Open in a new tab” or Chrome.'],
  'Nessun microfono trovato: controlla che sia collegato e attivo in Windows (Impostazioni → Privacy → Microfono).': ['Kein Mikrofon gefunden: Prüfe, ob es angeschlossen und in Windows aktiviert ist (Einstellungen → Datenschutz → Mikrofon).', 'No microphone found: check that it’s connected and enabled in Windows (Settings → Privacy → Microphone).'],
  'La dettatura di Chrome richiede internet: controlla la connessione.': ['Das Diktieren in Chrome braucht Internet: Prüfe die Verbindung.', 'Dictation in Chrome needs the internet: check your connection.'],
  'Non sento la tua voce: in Chrome (chrome://settings/content/microphone) scegli il microfono giusto e parla vicino al PC.': ['Ich höre dich nicht: Wähle in Chrome (chrome://settings/content/microphone) das richtige Mikrofon und sprich nah am PC.', 'I can’t hear you: in Chrome (chrome://settings/content/microphone) choose the right microphone and speak close to the PC.'],
  'Lingua non disponibile per la dettatura in questo browser.': ['Diese Sprache ist in diesem Browser nicht zum Diktieren verfügbar.', 'This language isn’t available for dictation in this browser.'],
  'Microfono: {error}': ['Mikrofon: {error}', 'Microphone: {error}'],
  '🎤 Ti ascolto…': ['🎤 Ich höre zu…', '🎤 Listening…'],
  // Messaggi del server ({n} = numero nel messaggio)
  'Accedi di nuovo': ['Bitte melde dich erneut an', 'Please sign in again'],
  'Errore {n}': ['Fehler {n}', 'Error {n}'],
  'Errore del server': ['Serverfehler', 'Server error'],
  'Limite giornaliero raggiunto. Si riprende domani!': ['Tageslimit erreicht. Morgen geht es weiter!', 'Daily limit reached. Back tomorrow!'],
  'Chiave API mancante in api/config.php': ['API-Schlüssel fehlt in api/config.php', 'API key missing in api/config.php'],
  'Servizio AI non raggiungibile': ['KI-Dienst nicht erreichbar', 'AI service unreachable'],
  'Errore del servizio AI ({n})': ['Fehler des KI-Dienstes ({n})', 'AI service error ({n})'],
  'Risposta AI non valida, riprova': ['Ungültige KI-Antwort, versuche es erneut', 'Invalid AI response, try again'],
  'Nessun testo da tradurre': ['Kein Text zum Übersetzen', 'No text to translate'],
  'Materia e testo (almeno {n} caratteri) obbligatori': ['Fach und Text (mindestens {n} Zeichen) sind erforderlich', 'Subject and text (at least {n} characters) are required'],
  'Materia e file obbligatori': ['Fach und Datei sind erforderlich', 'Subject and file are required'],
  'File troppo grande (max {n} MB)': ['Datei zu groß (max. {n} MB)', 'File too large (max {n} MB)'],
  'Formato non supportato (JPG, PNG, WEBP o PDF)': ['Format nicht unterstützt (JPG, PNG, WEBP oder PDF)', 'Unsupported format (JPG, PNG, WEBP or PDF)'],
  'Carica un file HTML (esercitazione del docente)': ['Lade eine HTML-Datei hoch (Arbeitsblatt der Lehrkraft)', 'Upload an HTML file (teacher worksheet)'],
  'Troppe esercitazioni salvate: eliminane qualcuna': ['Zu viele Arbeitsblätter gespeichert: Lösche einige', 'Too many worksheets saved: delete some'],
  'Gli artifact di claude.ai si aprono solo con l\'accesso a Claude: salvato come collegamento. Per usarlo anche con Villa AI scarica il file HTML dall\'artifact e importalo.': ['Artifacts von claude.ai öffnen sich nur mit Claude-Anmeldung: als Link gespeichert. Um es auch mit Villa AI zu nutzen, lade die HTML-Datei aus dem Artifact herunter und importiere sie.', 'claude.ai artifacts only open when signed in to Claude: saved as a link. To use it with Villa AI too, download the HTML file from the artifact and import it.'],
  'La pagina non si può scaricare come file: salvata come collegamento (si apre in una nuova scheda).': ['Die Seite lässt sich nicht als Datei herunterladen: als Link gespeichert (öffnet sich in einem neuen Tab).', 'The page can’t be downloaded as a file: saved as a link (opens in a new tab).'],
};

const LOCALES = { it: 'it-IT', de: 'de-DE', en: 'en-GB' };
const LANG_KEY = 'villaclass:lang'; // scritta da VillaClass (app.js) a ogni cambio di lingua
const T_ATTRS = ['placeholder', 'title', 'aria-label', 'label'];

/** Lingua scelta in VillaClass. */
function detectLang() {
  let lang = '';
  try { lang = localStorage.getItem(LANG_KEY) || ''; } catch { /* storage disattivato */ }
  if (!LOCALES[lang] && window.parent !== window) {
    try { lang = window.parent.document.documentElement.lang; } catch { /* altra origine */ }
  }
  return LOCALES[lang] ? lang : 'it';
}
let currentLang = detectLang();
const appLang = () => currentLang;
const uiLocale = () => LOCALES[currentLang];

/** Traduce un testo italiano; {nome} viene sostituito con args.nome. */
function T(text, args) {
  let key = String(text ?? '');
  if (!args && !Object.hasOwn(DICT, key)) {
    // Messaggi del server con un numero: «File troppo grande (max 6 MB)» → {n}
    const n = key.match(/\d+/)?.[0];
    const generic = n && key.replace(n, '{n}');
    if (generic && Object.hasOwn(DICT, generic)) { key = generic; args = { n }; }
  }
  const index = { de: 0, en: 1 }[currentLang];
  const out = index === undefined || !Object.hasOwn(DICT, key) ? key : DICT[key][index];
  return args ? out.replace(/\{(\w+)\}/g, (m, k) => args[k] ?? m) : out;
}

const attrEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** Testo traducibile dentro un template HTML. */
const tt = text => `<span data-t="${attrEsc(text)}">${attrEsc(T(text))}</span>`;
/** Attributo traducibile dentro un template HTML. */
const ta = (name, text) => `${name}="${attrEsc(T(text))}" data-t-${name}="${attrEsc(text)}"`;

/** Traduce tutti gli elementi marcati; la prima volta memorizza il testo italiano. */
function translatePage(root = document) {
  document.documentElement.lang = currentLang;
  const select = document.getElementById('appLangSel');
  if (select) select.value = currentLang;
  root.querySelectorAll('[data-t]').forEach(el => {
    if (!el.dataset.t) el.dataset.t = el.textContent.trim();
    el.textContent = T(el.dataset.t);
  });
  for (const name of T_ATTRS) {
    root.querySelectorAll(`[data-t-${name}]`).forEach(el => {
      const mark = 'data-t-' + name;
      if (!el.getAttribute(mark)) el.setAttribute(mark, el.getAttribute(name));
      el.setAttribute(name, T(el.getAttribute(mark)));
    });
  }
}

function applyLang(lang) {
  currentLang = lang;
  translatePage();
  document.dispatchEvent(new Event('villa:lang'));
}

translatePage();
window.addEventListener('storage', e => {
  if (e.key === LANG_KEY && detectLang() !== currentLang) applyLang(detectLang());
});
// Cambio di lingua da Villa Studio: localStorage aggiorna VillaClass, set_language la lingua dell'account.
document.getElementById('appLangSel').addEventListener('change', async e => {
  const language = e.target.value;
  try { localStorage.setItem(LANG_KEY, language); } catch { /* storage disattivato */ }
  applyLang(language);
  try { await api('auth.php', { action: 'set_language', language }); }
  catch { toast(T('Lingua non salvata: riprova.')); }
});
