/**
 * Villa Studio – frontend (vanilla JS, nessuna dipendenza).
 * Moduli: Impara (chat), Esercitati, Esame scritto, Esame orale (voce), Materiale, Progressi.
 * La chat con Villa AI è in assets/chat.js. Backend comune in ../api/ (accesso unico con VillaClass).
 */
'use strict';

// Dentro il riquadro di VillaClass il titolo c'è già: nasconde l'intestazione doppia
if (window.self !== window.top) document.documentElement.classList.add('embedded');

const SUBJECTS = ['Italiano', 'Storia', 'Geografia', 'Matematica', 'Scienze', 'Inglese',
  'Seconda lingua', 'Tecnologia', 'Arte e immagine', 'Musica', 'Educazione civica', 'Colloquio multidisciplinare'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Utility ---------- */

async function api(file, body) {
  const res = await fetch('../api/' + file, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { /* risposta non JSON */ }
  if (res.status === 401) {
    // Accesso unico: senza sessione si torna alla pagina di accesso di VillaClass
    (window.top || window).location.href = new URL('../', location.href).href;
    throw new Error('Accedi di nuovo');
  }
  if (!res.ok) throw new Error(data.error || 'Errore ' + res.status);
  return data;
}

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape HTML senza toccare il contenuto (per il codice). */
function escRaw(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);
}
/** Escape HTML per il testo normale (con conversione di eventuale LaTeX). */
function esc(s) {
  return escRaw(plainMath(s));
}

/** Rete di sicurezza: converte eventuale LaTeX residuo in testo leggibile. */
function plainMath(t) {
  let s = String(t ?? '');
  for (let i = 0; i < 5; i++) {
    s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) =>
      (/^[\w.,]+$/.test(a) ? a : '(' + a + ')') + '/' + (/^[\w.,]+$/.test(b) ? b : '(' + b + ')'));
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  }
  const sup = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹' };
  return s
    .replace(/\^\{?(\d)\}?/g, (m, d) => sup[d])
    .replace(/\\times/g, '×').replace(/\\cdot/g, '·').replace(/\\div/g, ':')
    .replace(/\\le(q)?\b/g, '≤').replace(/\\ge(q)?\b/g, '≥').replace(/\\neq\b/g, '≠')
    .replace(/\\pi\b/g, 'π').replace(/\\approx\b/g, '≈').replace(/\\pm\b/g, '±')
    .replace(/\\(left|right)\b/g, '').replace(/\\[,;! ]/g, ' ').replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\$\$?/g, '');
}

/** Formattazione inline: `codice`, **grassetto**, *corsivo*. */
function mdInline(raw) {
  const parts = raw.split('`');
  if (parts.length % 2 === 0) return mdEmph(esc(raw)); // backtick spaiato: niente codice inline
  return parts.map((p, i) => i % 2 ? `<code>${escRaw(p)}</code>` : mdEmph(esc(p))).join('');
}
function mdEmph(h) {
  return h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*(\S.+?)\*/g, '$1<i>$2</i>');
}

/** Markdown minimale e sicuro: titoli, elenchi puntati/numerati, blocchi di codice, codice inline. */
function md(text) {
  const lines = String(text ?? '').split('\n');
  let html = '', list = '', code = null;
  const closeList = () => { if (list) { html += `</${list}>`; list = ''; } };
  for (const raw of lines) {
    if (/^\s*```/.test(raw)) {
      if (code) { html += `<pre class="code">${escRaw(code.join('\n'))}</pre>`; code = null; }
      else { closeList(); code = []; }
      continue;
    }
    if (code) { code.push(raw); continue; }
    const ul = raw.match(/^\s*[-•*]\s+(.*)/), ol = raw.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const t = ul ? 'ul' : 'ol';
      if (list !== t) { closeList(); html += `<${t}>`; list = t; }
      html += `<li>${mdInline((ul || ol)[1])}</li>`;
      continue;
    }
    closeList();
    const h = raw.match(/^#{1,4}\s+(.*)/);
    if (h) html += `<p><b>${mdInline(h[1])}</b></p>`;
    else if (raw.trim()) html += `<p>${mdInline(raw)}</p>`;
  }
  if (code) html += `<pre class="code">${escRaw(code.join('\n'))}</pre>`;
  closeList();
  return html;
}

function toast(msg, ms = 3500) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}

async function busy(btn, fn) {
  const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
  try { return await fn(); } catch (e) { toast(e.message); } finally { btn.disabled = false; btn.innerHTML = label; }
}

const ctx = () => ({
  subject: $('#subject').value,
  topic: $('#topic').value.trim(),
  material_id: /^\d+$/.test($('#material').value) ? +$('#material').value : 0,
  resource_id: $('#material').value.startsWith('r') ? +$('#material').value.slice(1) : 0,
});
const hasSource = () => ctx().material_id > 0 || ctx().resource_id > 0;

function gradeHtml(g) {
  const n = Number(g) || 0;
  return `<div class="grade ${n >= 6 ? 'good' : 'bad'}">${n.toLocaleString('it-IT')}/10</div>`;
}

function listHtml(title, arr) {
  return Array.isArray(arr) && arr.length ? `<p><b>${title}</b></p><ul>${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
}

/* ---------- Voce: riconoscimento (Web Speech API) e sintesi ---------- */

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

/** Avvia la dettatura; onText(testo finale, testo provvisorio). Restituisce una funzione stop. */
function listen(onText, onEnd) {
  if (!SR) { toast('Dettatura non supportata da questo browser: usa Chrome o Safari, oppure scrivi.'); onEnd?.(); return () => {}; }
  const rec = new SR();
  rec.lang = 'it-IT'; rec.interimResults = true; rec.continuous = true;
  let finalText = '';
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    onText(finalText.trim(), interim);
  };
  const MIC_ERRORS = {
    'not-allowed': 'Microfono bloccato: clicca il lucchetto accanto all\'indirizzo → Microfono → Consenti, poi ricarica la pagina.',
    'service-not-allowed': 'Dettatura non consentita in questo browser/riquadro: prova «Apri in una nuova scheda» oppure Chrome.',
    'audio-capture': 'Nessun microfono trovato: controlla che sia collegato e attivo in Windows (Impostazioni → Privacy → Microfono).',
    'network': 'La dettatura di Chrome richiede internet: controlla la connessione.',
    'no-speech': 'Non sento la tua voce: in Chrome (chrome://settings/content/microphone) scegli il microfono giusto e parla vicino al PC.',
    'language-not-supported': 'Lingua italiana non disponibile per la dettatura in questo browser.',
  };
  let heard = false;
  rec.onresult = (orig => e => { heard = true; orig(e); })(rec.onresult);
  rec.onerror = e => { if (e.error !== 'aborted') toast(MIC_ERRORS[e.error] || 'Microfono: ' + e.error, 9000); };
  rec.onaudiostart = () => toast('🎤 Ti ascolto…', 2500);
  rec.onend = () => onEnd?.();
  try { rec.start(); } catch (err) { toast('Microfono: ' + err.message, 8000); onEnd?.(); return () => {}; }
  return () => rec.stop();
}

/* ---------- Voce (lettura ad alta voce) ---------- */

const VOICE_KEY = 'villa:voce';

/** Voci italiane del browser, dalla più naturale alla più «robotica». */
function italianVoices() {
  if (!('speechSynthesis' in window)) return [];
  const score = v => (/natural|neural/i.test(v.name) ? 0 : /online/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : v.localService ? 4 : 3)
    + (v.lang.toLowerCase() === 'it-it' ? 0 : 0.5);
  return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('it')).sort((a, b) => score(a) - score(b));
}

/** Lingua di lettura dalla materia scelta: l'inglese si legge con voce inglese, la seconda lingua con voce francese. */
function readingLang() {
  const subject = ($('#subject')?.value || '').toLowerCase();
  if (subject.startsWith('inglese')) return 'en';
  if (subject.startsWith('seconda lingua')) return 'fr';
  return 'it';
}

/** Voce migliore per una lingua straniera (naturali prima; inglese britannico prima). */
function foreignVoice(lang) {
  if (!('speechSynthesis' in window)) return null;
  const pref = { en: 'en-gb', fr: 'fr-fr' }[lang];
  const score = v => (/natural|neural/i.test(v.name) ? 0 : /online/i.test(v.name) ? 1 : /google/i.test(v.name) ? 2 : 3)
    + (v.lang.toLowerCase() === pref ? 0 : 0.5);
  return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang)).sort((a, b) => score(a) - score(b))[0] || null;
}

function chosenVoice() {
  const voices = italianVoices();
  let saved = '';
  try { saved = localStorage.getItem(VOICE_KEY) || ''; } catch { /* storage disattivato */ }
  return voices.find(v => v.name === saved) || voices[0] || null;
}

/* ---------- Lettore: legge frase per frase, con pausa e ripetizione ---------- */

/** Testo leggibile di un blocco (messaggio, domanda con opzioni A/B/C/D), senza pulsanti e campi. */
function blockText(box) {
  const copy = box.cloneNode(true);
  copy.querySelectorAll('.read-btn, [data-read], .fb, textarea, .row, .mic, .chk').forEach(n => n.remove());
  copy.querySelectorAll('.opt').forEach((o, j) => { o.textContent = `${'ABCDEF'[j] || j + 1}) ${o.textContent.trim().replace(/[.!?]?$/, '.')}`; o.style.display = 'block'; });
  copy.querySelectorAll('p > b:first-child').forEach(b => { b.textContent = b.textContent.replace(/^(\d+)\.$/, '$1)'); });
  // innerText conserva gli a capo solo se l'elemento è nella pagina: copia fuori schermo
  copy.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;opacity:0;pointer-events:none';
  document.body.append(copy);
  const text = copy.innerText;
  copy.remove();
  return text;
}

const Reader = {
  parts: [], index: 0, playing: false, session: 0,

  /** Testo → frasi (senza simboli markdown), per poter ripetere o saltare un passaggio. */
  split(text) {
    const clean = String(text).replace(/[*_#`>]/g, '').replace(/→/g, ', ').replace(/\s*\n\s*/g, '\n');
    return clean.split(/(?<=[.!?…;:])\s+|\n+/).map(t => t.trim()).filter(t => /[\p{L}\p{N}]/u.test(t));
  },

  lang: 'it',
  play(text, lang = 'it') {
    if (!('speechSynthesis' in window)) { toast('La lettura ad alta voce non è supportata da questo browser.'); return; }
    this.lang = lang;
    this.parts = this.split(text);
    this.index = 0;
    if (!this.parts.length) return;
    this.playing = true;
    this.speakCurrent();
  },

  speakCurrent() {
    speechSynthesis.cancel();
    const mine = ++this.session;
    const u = new SpeechSynthesisUtterance(this.parts[this.index]);
    u.lang = { it: 'it-IT', en: 'en-GB', fr: 'fr-FR' }[this.lang] || 'it-IT';
    const v = this.lang === 'it' ? chosenVoice() : foreignVoice(this.lang);
    if (v) { u.voice = v; u.lang = v.lang; }
    // Lingue straniere un po' più lente: è un ascolto per uno studente
    u.rate = (v && /natural|neural|online|google/i.test(v.name) ? 1 : 0.92) * (this.lang === 'it' ? 1 : 0.9) * this.speed;
    u.onend = () => {
      if (mine !== this.session || !this.playing) return;
      if (this.index < this.parts.length - 1) { this.index++; this.speakCurrent(); }
      else { this.playing = false; this.render(); }
    };
    speechSynthesis.speak(u);
    this.render();
  },

  speed: 1,
  pause()   { this.playing = false; this.session++; if ('speechSynthesis' in window) speechSynthesis.cancel(); this.render(); },
  resume()  { if (!this.parts.length) return; this.playing = true; this.speakCurrent(); },
  toggle()  { this.playing ? this.pause() : this.resume(); },
  repeat()  { this.playing = true; this.speakCurrent(); },
  prev()    { this.index = Math.max(0, this.index - 1); this.playing = true; this.speakCurrent(); },
  next()    { if (this.index < this.parts.length - 1) { this.index++; this.playing = true; this.speakCurrent(); } },
  restart() { this.index = 0; this.playing = true; this.speakCurrent(); },
  stop()    { this.pause(); this.parts = []; this.render(); },

  render() {
    const bar = $('#readerBar');
    if (!bar) return;
    bar.classList.toggle('hidden', !this.parts.length);
    if (!this.parts.length) return;
    $('#rdText').textContent = this.parts[this.index];
    $('#rdPos').textContent = `${this.index + 1}/${this.parts.length}`;
    $('#rdToggle').textContent = this.playing ? '⏸' : '▶';
    $('#rdToggle').setAttribute('aria-label', this.playing ? 'Pausa' : 'Riprendi');
  },
};

function speak(text) { Reader.play(text); }

// Barra del lettore (una sola, in fondo alla pagina)
document.body.insertAdjacentHTML('beforeend', `
  <div id="readerBar" class="reader hidden" role="region" aria-label="Lettura ad alta voce">
    <span class="rd-pos" id="rdPos"></span>
    <span class="rd-text" id="rdText"></span>
    <span class="rd-btns">
      <button type="button" data-rd="restart" aria-label="Dall'inizio" title="Dall'inizio">⏮</button>
      <button type="button" data-rd="prev" aria-label="Frase precedente" title="Frase precedente">⏪</button>
      <button type="button" data-rd="toggle" id="rdToggle" aria-label="Pausa" title="Pausa / riprendi">⏸</button>
      <button type="button" data-rd="repeat" aria-label="Ripeti la frase" title="Ripeti la frase">↺</button>
      <button type="button" data-rd="next" aria-label="Frase successiva" title="Frase successiva">⏩</button>
      <button type="button" data-rd="speed" id="rdSpeed" aria-label="Velocità" title="Velocità">1×</button>
      <button type="button" data-rd="stop" aria-label="Chiudi" title="Ferma e chiudi">✕</button>
    </span>
  </div>`);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rd]');
  if (b) {
    const action = b.dataset.rd;
    if (action === 'speed') {
      Reader.speed = Reader.speed === 1 ? 0.8 : Reader.speed === 0.8 ? 1.2 : 1;
      b.textContent = String(Reader.speed).replace('.', ',') + '×';
      if (Reader.playing) Reader.repeat();
    } else Reader[action]();
    return;
  }
  // 🔊 su un messaggio o un testo: legge quel blocco
  const r = e.target.closest('[data-read]');
  if (!r) return;
  const box = r.dataset.read ? document.getElementById(r.dataset.read) : r.closest('.msg, .q');
  if (box) Reader.play(blockText(box), r.dataset.lang || 'it');
});
document.addEventListener('keydown', e => {
  if (!Reader.parts.length || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); Reader.toggle(); }
  if (e.key === 'ArrowLeft') Reader.prev();
  if (e.key === 'ArrowRight') Reader.next();
});
window.addEventListener('pagehide', () => { Reader.stop(); });

/** Menu «Voce» nella scheda dell'esame orale: elenca le voci italiane e ricorda la scelta. */
function fillVoices() {
  const sel = $('#oVoiceName');
  if (!sel) return;
  const voices = italianVoices();
  const current = chosenVoice();
  sel.innerHTML = voices.length
    ? voices.map(v => `<option value="${escRaw(v.name)}"${current && v.name === current.name ? ' selected' : ''}>${escRaw(v.name.replace(/^Microsoft\s+/, '').replace(/\s+-\s+.*$/, ''))}${/natural|neural|online|google/i.test(v.name) ? ' ★' : ''}</option>`).join('')
    : '<option value="">Voce predefinita</option>';
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fillVoices);
document.addEventListener('change', e => {
  if (e.target.id !== 'oVoiceName') return;
  try { localStorage.setItem(VOICE_KEY, e.target.value); } catch { /* ignora */ }
});
document.addEventListener('click', e => {
  if (e.target.id === 'oVoiceTest') speak('Ciao! Sono la voce del colloquio. Ti farò qualche domanda, rispondi con calma.');
});

/** Pulsanti 🎤 generici collegati a un input (data-mic="idInput"). */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mic]');
  if (!b) return;
  const input = document.getElementById(b.dataset.mic);
  if (b._stop) { b._stop(); return; }
  const base = input.value ? input.value + ' ' : '';
  b.classList.add('rec');
  b._stop = listen((fin, interim) => { input.value = base + fin + (interim ? ' ' + interim : ''); },
    () => { b.classList.remove('rec'); b._stop = null; });
});

/* ---------- Tabs e contesto ---------- */

$('#subject').innerHTML = SUBJECTS.map(s => `<option>${s}</option>`).join('');

$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  $$('#tabs button').forEach(x => x.classList.toggle('active', x === b));
  $$('.tab').forEach(t => t.classList.toggle('hidden', t.id !== 'tab-' + b.dataset.tab));
  $('#contextBar').classList.toggle('hidden', ['progressi', 'esercitazioni'].includes(b.dataset.tab));
  if (b.dataset.tab === 'progressi') loadProgress();
  if (b.dataset.tab === 'esercitazioni') loadResources();
});

/* ---------- IMPARA ---------- */

let learnHistory = [];

const READ_BTN = '<button type="button" class="read-btn" data-read aria-label="Leggi ad alta voce" title="Leggi ad alta voce">🔊</button>';
/** 🌐 accanto al 🔊 quando la materia è una lingua straniera (o l'app non è in italiano). */
const TR_BTN = '<button type="button" class="read-btn tr-btn" data-translate aria-label="Traduci" title="Traduci nella lingua dell\'app">🌐</button>';
const trBtn = () => (readingLang() !== 'it' || appLang() !== 'it') ? TR_BTN : '';

function renderChat(el, hist) {
  el.innerHTML = hist.map(m => `<div class="msg ${m.role}">${m.role === 'assistant' ? READ_BTN + trBtn() + md(m.text) : esc(m.text)}</div>`).join('');
  el.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('#learnForm').addEventListener('submit', e => {
  e.preventDefault();
  const btn = e.submitter || $('#learnForm button[type=submit]');
  const q = $('#learnInput').value.trim();
  if (!q && !$('#topic').value.trim() && !hasSource()) { toast('Scrivi un argomento o una domanda'); return; }
  learnHistory.push({ role: 'user', text: q || `Spiegami: ${$('#topic').value.trim() || 'il materiale selezionato'}` });
  renderChat($('#learnChat'), learnHistory);
  $('#learnInput').value = '';
  busy(btn, async () => {
    try {
      const r = await api('ai.php', { action: 'learn', ...ctx(), history: learnHistory });
      learnHistory.push({ role: 'assistant', text: r.reply });
    } catch (err) { learnHistory.pop(); throw err; } finally { renderChat($('#learnChat'), learnHistory); }
  });
});

$('#pracRead').addEventListener('click', e => {
  Reader.play($$('#pracArea .q').map(blockText).join('\n'), e.currentTarget.dataset.lang || readingLang());
});

$('#learnReset').addEventListener('click', () => { learnHistory = []; $('#learnChat').innerHTML = ''; });

/* ---------- ESERCITATI ---------- */

$('#pracStart').addEventListener('click', e => busy(e.currentTarget, async () => {
  if (!ctx().topic && !hasSource()) { toast('Indica un argomento o scegli un materiale'); return; }
  const r = await api('ai.php', { action: 'practice_generate', ...ctx(), count: +$('#pracCount').value });
  renderPractice(r.questions || []);
}));

function renderPractice(qs) {
  const area = $('#pracArea');
  const lang = readingLang();
  $('#pracRead').classList.toggle('hidden', !qs.length);
  $('#pracRead').dataset.lang = lang;
  const scores = new Array(qs.length).fill(null);
  area.innerHTML = qs.map((q, i) => `
    <div class="q" data-i="${i}" id="pq${i}">
      <button type="button" class="read-btn" data-read="pq${i}" data-lang="${lang}" aria-label="Leggi la domanda" title="Leggi la domanda e le risposte">🔊</button>${trBtn()}
      <p><b>${i + 1}.</b> ${esc(q.q)}</p>
      ${q.type === 'mc'
        ? (q.options || []).map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join('')
        : `<textarea rows="3" placeholder="Scrivi o detta la risposta" id="pa${i}"></textarea>
           <div class="row"><button class="btn mic" data-mic="pa${i}">🎤</button><button class="btn primary chk">Controlla</button></div>`}
      <div class="fb hidden"></div>
    </div>`).join('') + '<div id="pracSummary"></div>';

  const done = () => {
    if (scores.some(s => s === null)) return;
    const grade = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 2) / 2;
    $('#pracSummary').innerHTML = `<div class="card">${gradeHtml(grade)}<p class="muted" style="text-align:center">Risultato della serie</p></div>`;
    api('ai.php', { action: 'practice_save', ...ctx(), grade, n: qs.length }).catch(() => {});
  };

  $$('.q', area).forEach(box => {
    const i = +box.dataset.i, q = qs[i], fb = $('.fb', box);
    $$('.opt', box).forEach(btn => btn.addEventListener('click', () => {
      if (scores[i] !== null) return;
      const j = +btn.dataset.j, ok = j === +q.answer;
      btn.classList.add(ok ? 'ok' : 'ko');
      $$('.opt', box)[+q.answer]?.classList.add('ok');
      fb.innerHTML = (ok ? '✅ Giusto! ' : '❌ Non proprio. ') + esc(q.explain || '');
      fb.classList.remove('hidden');
      scores[i] = ok ? 10 : 3; done();
    }));
    $('.chk', box)?.addEventListener('click', ev => busy(ev.currentTarget, async () => {
      const ans = $('textarea', box).value.trim();
      if (!ans) { toast('Scrivi prima una risposta'); return; }
      const r = await api('ai.php', { action: 'practice_check', subject: ctx().subject, q: q.q, model_answer: q.model_answer, student_answer: ans });
      fb.innerHTML = `<b>${r.correct ? '✅' : '📝'} ${esc(r.score)}/10</b> – ${esc(r.feedback)}<br><span class="muted small">Risposta di riferimento: ${esc(q.model_answer)}</span>`;
      fb.classList.remove('hidden');
      scores[i] = Number(r.score) || 0; done();
    }));
  });
}

/* ---------- ESAME SCRITTO ---------- */

$('#wKind').addEventListener('change', () => $('#wLangWrap').classList.toggle('hidden', $('#wKind').value !== 'lingue'));

let timerId = null;

$('#wStart').addEventListener('click', e => busy(e.currentTarget, async () => {
  const kind = $('#wKind').value;
  if (kind === 'misto' && !ctx().topic && !hasSource()) { toast('Per la verifica indica un argomento o un materiale'); return; }
  const exam = await api('ai.php', { action: 'written_generate', ...ctx(), kind, language: $('#wLang').value });
  renderWritten(exam, +$('#wMinutes').value);
}));

function renderWritten(exam, minutes) {
  $('#examChooser').classList.add('hidden');
  const qs = exam.questions || [];
  const area = $('#examArea');
  area.innerHTML = `
    <div class="timer" id="timer"></div>
    <div class="card"><h3>${esc(exam.title)}</h3><p>${esc(exam.instructions)}</p>
      ${exam.text ? `<div class="reading" id="examReading">${esc(exam.text)}</div><button type="button" class="btn ghost small" data-read="examReading" data-lang="${readingLang()}">🔊 Leggi il testo</button>${readingLang() !== 'it' || appLang() !== 'it' ? '<button type="button" class="btn ghost small" data-translate="examReading">🌐 Traduci il testo</button>' : ''}` : ''}</div>
    ${qs.map((q, i) => `<div class="q"><button type="button" class="read-btn" data-read data-lang="${readingLang()}" aria-label="Leggi la domanda" title="Leggi la domanda e le risposte">🔊</button>${trBtn()}<p><b>${i + 1}.</b> ${esc(q.q)}</p>
      ${q.type === 'mc'
        ? (q.options || []).map((o, j) => `<label class="check opt-label">${'ABCDEF'[j] || j + 1}) <input type="radio" name="w${i}" value="${j}"> ${esc(o)}</label>`).join('')
        : `<textarea id="w${i}" rows="${qs.length === 1 ? 14 : 4}"></textarea>`}
    </div>`).join('')}
    <div class="row"><button class="btn primary" id="wSubmit">Consegna</button>
    <button class="btn ghost" id="wCancel">Annulla</button></div>`;

  const end = Date.now() + minutes * 60000;
  clearInterval(timerId);
  timerId = setInterval(() => {
    const s = Math.max(0, Math.round((end - Date.now()) / 1000));
    $('#timer').textContent = `⏱️ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (s === 0) { clearInterval(timerId); toast('Tempo scaduto: consegna automatica'); $('#wSubmit').click(); }
  }, 1000);

  $('#wCancel').addEventListener('click', resetExam);
  $('#wSubmit').addEventListener('click', ev => busy(ev.currentTarget, async () => {
    clearInterval(timerId);
    const answers = qs.map((q, i) => q.type === 'mc'
      ? { q: i + 1, scelta: $(`input[name=w${i}]:checked`)?.value ?? null }
      : { q: i + 1, testo: $(`#w${i}`).value.trim() });
    const r = await api('ai.php', { action: 'written_grade', subject: ctx().subject, exam, answers });
    area.innerHTML = `<div class="card">${gradeHtml(r.grade)}
      <p>${esc(r.comment)}</p>${listHtml('Punti di forza', r.strengths)}${listHtml('Da migliorare', r.improve)}</div>
      ${(r.per_question || []).map((p, i) => `<div class="q"><p><b>${i + 1}.</b> ${esc(qs[i]?.q)}</p>
        <div class="fb"><b>${esc(p.score)}/10</b> – ${esc(p.feedback)}</div></div>`).join('')}
      <button class="btn primary" id="wAgain">Nuova simulazione</button>`;
    $('#wAgain').addEventListener('click', resetExam);
  }));
}

function resetExam() {
  clearInterval(timerId);
  if (oral.stop) oral.stop();
  Reader.stop();
  $('#examArea').innerHTML = '';
  $('#examChooser').classList.remove('hidden');
}

/* ---------- ESAME ORALE ---------- */

const oral = { history: [], stop: null, path: '' };

$('#oStart').addEventListener('click', e => busy(e.currentTarget, async () => {
  oral.history = []; oral.path = $('#oPath').value.trim();
  $('#examChooser').classList.add('hidden');
  $('#examArea').innerHTML = `
    <div class="card oral-live">
      <h3>🗣️ Colloquio orale</h3>
      <div class="chat" id="oralChat"></div>
      <p class="muted small" id="oralHint">Premi il microfono, rispondi, poi premi di nuovo per fermare.</p>
      <button class="btn primary bigmic" id="oralMic">🎤</button>
      <textarea id="oralText" rows="3" placeholder="La tua risposta (puoi correggerla prima di inviare)"></textarea>
      <div class="row" style="justify-content:center">
        <button class="btn primary" id="oralSend">Invia risposta</button>
        <button class="btn ghost" id="oralEnd">Termina e valuta</button>
        <button class="btn ghost" id="oralCancel">Annulla</button>
      </div>
    </div>`;
  $('#oralMic').addEventListener('click', toggleOralMic);
  $('#oralSend').addEventListener('click', ev => busy(ev.currentTarget, sendOral));
  $('#oralEnd').addEventListener('click', ev => busy(ev.currentTarget, gradeOral));
  $('#oralCancel').addEventListener('click', resetExam);
  await oralTurn();
}));

function toggleOralMic() {
  const btn = $('#oralMic');
  if (oral.stop) { oral.stop(); return; }
  Reader.stop();
  const ta = $('#oralText'), base = ta.value ? ta.value + ' ' : '';
  btn.classList.add('rec');
  oral.stop = listen((fin, interim) => { ta.value = base + fin + (interim ? ' ' + interim : ''); },
    () => { btn.classList.remove('rec'); oral.stop = null; });
}

async function oralTurn() {
  const r = await api('ai.php', { action: 'oral_turn', ...ctx(), path: oral.path, history: oral.history });
  oral.history.push({ role: 'assistant', text: r.reply });
  renderChat($('#oralChat'), oral.history);
  if ($('#oVoice').checked) speak(r.reply);
  if (r.done) { $('#oralHint').textContent = 'Il colloquio è concluso: premi "Termina e valuta".'; }
}

async function sendOral() {
  if (oral.stop) oral.stop();
  const t = $('#oralText').value.trim();
  if (!t) { toast('Rispondi prima a voce o per iscritto'); return; }
  oral.history.push({ role: 'user', text: t });
  $('#oralText').value = '';
  renderChat($('#oralChat'), oral.history);
  try { await oralTurn(); } catch (e) { oral.history.pop(); $('#oralText').value = t; renderChat($('#oralChat'), oral.history); throw e; }
}

async function gradeOral() {
  if (oral.stop) oral.stop();
  if (oral.history.filter(m => m.role === 'user').length < 2) { toast('Rispondi ad almeno due domande prima della valutazione'); return; }
  Reader.stop();
  const r = await api('ai.php', { action: 'oral_grade', subject: ctx().subject, history: oral.history });
  const c = r.criteria || {};
  $('#examArea').innerHTML = `<div class="card">${gradeHtml(r.grade)}
    <p>${esc(r.comment)}</p>
    <ul>${Object.entries(c).map(([k, v]) => `<li>${esc(k)}: <b>${esc(v)}/10</b></li>`).join('')}</ul>
    ${listHtml('Punti di forza', r.strengths)}${listHtml('Da migliorare', r.improve)}
    <button class="btn primary" id="oAgain">Nuova simulazione</button></div>`;
  $('#oAgain').addEventListener('click', resetExam);
  if ($('#oVoice').checked) speak(`Voto ${r.grade}. ${r.comment || ''}`);
}

/* ---------- MATERIALE ---------- */

async function loadMaterials() {
  try {
    const r = await api('materials.php', { action: 'list' });
    const items = r.items || [];
    const res = await api('resources.php', { action: 'list' }).then(x => x.items || []).catch(() => []);
    resources = res;
    const keep = $('#material').value;
    $('#material').innerHTML = '<option value="0">— nessuno —</option>' +
      (items.length ? `<optgroup label="Il tuo materiale">${items.map(m => `<option value="${m.id}">${esc(m.subject)}: ${esc(m.title)}</option>`).join('')}</optgroup>` : '') +
      (res.some(x => +x.size > 0) ? `<optgroup label="Esercitazioni del docente">${res.filter(x => +x.size > 0).map(x => `<option value="r${x.id}">${esc(x.subject || 'Altro')}: ${esc(x.title)}</option>`).join('')}</optgroup>` : '');
    if ([...$('#material').options].some(o => o.value === keep)) $('#material').value = keep;
    $('#matList').innerHTML = items.length ? `<div class="card"><h3>Il tuo materiale</h3>${items.map(m => `
      <div class="list-item"><span><b>${esc(m.title)}</b><br><span class="muted small">${esc(m.subject)} · ${m.chars} caratteri</span></span>
      <button class="btn ghost small" data-del="${m.id}">Elimina</button></div>`).join('')}</div>` : '';
  } catch (e) { toast(e.message); }
}

$('#matList').addEventListener('click', async e => {
  const b = e.target.closest('[data-del]');
  if (!b || !confirm('Eliminare questo materiale?')) return;
  await api('materials.php', { action: 'delete', id: +b.dataset.del });
  loadMaterials();
});

/** Ridimensiona una foto (max 1600px, JPEG) per ridurre peso e costi. */
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
    };
    img.onerror = () => reject(new Error('Immagine non leggibile'));
    img.src = URL.createObjectURL(file);
  });
}

const fileToB64 = f => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f);
});

$('#matSave').addEventListener('click', e => busy(e.currentTarget, async () => {
  const file = $('#matFile').files[0], text = $('#matText').value.trim();
  const base = { subject: $('#subject').value, title: $('#matTitle').value.trim() };
  $('#matMsg').textContent = '';
  let r;
  if (file) {
    $('#matMsg').textContent = 'Lettura del materiale in corso…';
    if (file.type === 'application/pdf') {
      r = await api('materials.php', { action: 'add_file', ...base, mime: 'application/pdf', data: await fileToB64(file) });
    } else {
      r = await api('materials.php', { action: 'add_file', ...base, mime: 'image/jpeg', data: await resizeImage(file) });
    }
  } else if (text) {
    r = await api('materials.php', { action: 'add_text', ...base, content: text });
  } else { toast('Scegli una foto/PDF o incolla del testo'); return; }
  $('#matMsg').textContent = '✅ Salvato. Anteprima: ' + (r.preview || '').slice(0, 160) + '…';
  $('#matFile').value = ''; $('#matText').value = ''; $('#matTitle').value = '';
  await loadMaterials();
  $('#material').value = String(r.id);
}));

/* ---------- PROGRESSI ---------- */

const MODE = { written: '⏱️ Scritto', oral: '🗣️ Orale', practice_set: '✏️ Esercizi' };

async function loadProgress() {
  $('#progArea').innerHTML = '<p class="muted"><span class="spinner"></span> Caricamento…</p>';
  try {
    const r = await api('ai.php', { action: 'results' });
    const items = r.items || [];
    if (!items.length) { $('#progArea').innerHTML = '<div class="card muted">Ancora nessun risultato. Inizia con un esercizio!</div>'; return; }
    // Media per materia
    const by = {};
    items.forEach(i => { if (i.grade !== null) (by[i.subject] ||= []).push(+i.grade); });
    const avg = Object.entries(by).map(([s, g]) => [s, g.reduce((a, b) => a + b, 0) / g.length])
      .sort((a, b) => a[1] - b[1]);
    $('#progArea').innerHTML = `
      <div class="card"><h3>Media per materia</h3>${avg.map(([s, a]) => `
        <div class="list-item"><span>${esc(s)}</span><b class="${a >= 6 ? '' : 'error'}">${a.toFixed(1)}</b></div>`).join('')}
        <p class="muted small">Le materie in cima sono quelle su cui conviene lavorare di più.</p></div>
      <div class="card"><h3>Ultime attività</h3>${items.map(i => `
        <div class="list-item"><span>${MODE[i.mode] || esc(i.mode)} · ${esc(i.subject)}<br>
        <span class="muted small">${new Date(i.created_at.replace(' ', 'T') + 'Z').toLocaleString('it-IT')}${i.details?.comment ? ' – ' + esc(i.details.comment).slice(0, 120) + '…' : ''}</span></span>
        <b>${i.grade !== null ? (+i.grade).toLocaleString('it-IT') : '–'}</b></div>`).join('')}</div>`;
  } catch (e) { $('#progArea').innerHTML = `<div class="card error">${esc(e.message)}</div>`; }
}

/* ---------- Esercitazioni dei docenti (file HTML) ---------- */

let resources = [];

function resSubjects() {
  const opts = SUBJECTS.map(x => `<option>${esc(x)}</option>`).join('');
  $('#resSubject').innerHTML = opts;
  $('#resSubject').value = $('#subject').value || SUBJECTS[0];
}

async function loadResources() {
  try {
    const r = await api('resources.php', { action: 'list' });
    resources = r.items || [];
    const used = [...new Set(resources.map(x => x.subject).filter(Boolean))];
    const keep = $('#resFilter').value;
    $('#resFilter').innerHTML = '<option value="">Tutte le materie</option>' + used.map(x => `<option>${esc(x)}</option>`).join('');
    $('#resFilter').value = used.includes(keep) ? keep : '';
    renderResources();
  } catch (e) { toast(e.message); }
}

function renderResources() {
  const f = $('#resFilter').value;
  const items = resources.filter(x => !f || x.subject === f);
  if (!items.length) {
    $('#resList').innerHTML = `<p class="muted">${resources.length ? 'Nessuna esercitazione per questa materia.' : 'Ancora nessuna esercitazione: importa il primo file HTML del docente.'}</p>`;
    return;
  }
  const groups = {};
  items.forEach(x => (groups[x.subject || 'Altro'] ||= []).push(x));
  $('#resList').innerHTML = Object.entries(groups).map(([subject, list]) => `
    <div class="card"><h3>${esc(subject)}</h3>${list.map(x => `
      <div class="list-item res-item">
        <button class="res-open" type="button" data-open="${x.id}"><b>${esc(x.title)}</b><br>
          <span class="muted small">${new Date(x.created_at.replace(' ', 'T')).toLocaleDateString('it-IT')} · ${+x.size > 0 ? Math.round(x.size / 1024) + ' KB' : '🔗 collegamento, si apre in una nuova scheda'}</span></button>
        <span class="res-actions">
          <button class="btn primary small" type="button" data-open="${x.id}">Apri</button>
          ${+x.size > 0 ? `<button class="btn ghost small" type="button" data-ask="${x.id}">Chiedi a Villa AI</button>` : ''}
          <button class="btn ghost small" type="button" data-rename="${x.id}">Rinomina</button>
          <button class="btn ghost small" type="button" data-resdel="${x.id}">Elimina</button>
        </span>
      </div>`).join('')}</div>`).join('');
}

function openResource(id) {
  const x = resources.find(r => String(r.id) === String(id));
  if (x && !(+x.size > 0) && x.url) {
    window.open(x.url, '_blank', 'noopener');
    return;
  }
  const url = `../api/resource_view.php?id=${encodeURIComponent(id)}`;
  $('#resTitle').textContent = x ? x.title : 'Esercitazione';
  $('#resNewTab').href = url;
  $('#resFrame').src = url;
  $('#resViewer').classList.remove('hidden');
  $('#resViewer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('#resFilter').addEventListener('change', renderResources);
$('#resClose').addEventListener('click', () => {
  $('#resViewer').classList.add('hidden');
  $('#resFrame').removeAttribute('src');
  $('#resFrame').src = 'about:blank';
});
$('#resList').addEventListener('click', async e => {
  const open = e.target.closest('[data-open]');
  if (open) { openResource(open.dataset.open); return; }
  const ask = e.target.closest('[data-ask]');
  if (ask) {
    const x = resources.find(r => String(r.id) === ask.dataset.ask);
    if (x?.subject && [...$('#subject').options].some(o => o.value === x.subject)) $('#subject').value = x.subject;
    $('#material').value = 'r' + ask.dataset.ask;
    document.querySelector('[data-tab="impara"]').click();
    $('#learnInput').focus();
    return;
  }
  const ren = e.target.closest('[data-rename]');
  if (ren) {
    const x = resources.find(r => String(r.id) === ren.dataset.rename);
    const title = prompt('Nuovo titolo', x?.title || '');
    if (title === null) return;
    const subject = prompt('Materia', x?.subject || '') ?? x?.subject;
    await api('resources.php', { action: 'rename', id: +ren.dataset.rename, title, subject }).catch(err => toast(err.message));
    loadResources();
    loadMaterials();
    return;
  }
  const del = e.target.closest('[data-resdel]');
  if (del && confirm('Eliminare questa esercitazione?')) {
    await api('resources.php', { action: 'delete', id: +del.dataset.resdel }).catch(err => toast(err.message));
    loadResources();
    loadMaterials();
  }
});
$('#resAdd').addEventListener('click', e => busy(e.currentTarget, async () => {
  const files = [...$('#resFile').files];
  if (!files.length) { toast('Scegli uno o più file HTML'); return; }
  let ok = 0;
  for (const file of files) {
    if (file.size > 5 * 1024 * 1024) { toast(`${file.name}: troppo grande (max 5 MB)`); continue; }
    const html = await file.text();
    const title = (html.match(/<title[^>]*>([^<]{1,150})<\/title>/i)?.[1] || file.name.replace(/\.html?$/i, '')).trim();
    await api('resources.php', { action: 'add', title, subject: $('#resSubject').value, html });
    ok++;
  }
  $('#resFile').value = '';
  $('#resMsg').textContent = ok ? `${ok} esercitazione/i importata/e.` : '';
  await loadResources();
  loadMaterials();
}));
$('#resAddUrl').addEventListener('click', e => busy(e.currentTarget, async () => {
  const url = $('#resUrl').value.trim();
  if (!/^https?:\/\//i.test(url)) { toast('Incolla un link completo (https://…)'); return; }
  $('#resMsg').textContent = 'Scaricamento in corso…';
  try {
    const r = await api('resources.php', { action: 'add_url', url, subject: $('#resSubject').value });
    $('#resUrl').value = '';
    $('#resMsg').textContent = r.kind === 'html' ? 'Esercitazione scaricata e importata.' : (r.note || 'Salvata come collegamento.');
  } catch (err) { $('#resMsg').textContent = ''; throw err; }
  await loadResources();
  loadMaterials();
}));
resSubjects();

/* ---------- Traduci ---------- */

/** Lingua scelta in VillaClass (it/de/en): salvata con l'agenda dell'account. */
function appLang() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith('villaclass:agenda:')) {
        const l = JSON.parse(localStorage.getItem(k))?.state?.language;
        if (['it', 'de', 'en'].includes(l)) return l;
      }
    }
  } catch { /* nessuna lingua salvata */ }
  const doc = (window.parent !== window && window.parent.document?.documentElement.lang) || '';
  return ['de', 'en'].includes(doc) ? doc : 'it';
}
const LANG_NAME = { it: 'italiano', de: 'tedesco (Deutsch)', en: 'inglese (English)' };

function openTranslator(text) {
  const target = appLang();
  $('#trTarget').textContent = '→ ' + LANG_NAME[target];
  $('#trSource').value = (text || '').trim();
  $('#trOut').innerHTML = '';
  $('#trDialog').showModal();
  if ($('#trSource').value) $('#trGo').click(); else $('#trSource').focus();
}
$('#trGo').addEventListener('click', e => busy(e.currentTarget, async () => {
  const text = $('#trSource').value.trim();
  if (!text) { toast('Scrivi o incolla il testo da tradurre'); return; }
  $('#trOut').innerHTML = '<span class="muted">Traduzione in corso…</span>';
  try {
    const r = await api('ai.php', { action: 'translate', text: text.slice(0, 4000), target: appLang() });
    $('#trOut').innerHTML = md(r.translation);
  } catch (err) { $('#trOut').innerHTML = ''; throw err; }
}));
$('#trRead').addEventListener('click', () => Reader.play($('#trSource').value, readingLang() === 'it' ? 'en' : readingLang()));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-translate], [data-translate-open]');
  if (!b) return;
  // Testo selezionato con il mouse? Ha la precedenza.
  const sel = String(window.getSelection() || '').trim();
  if (b.hasAttribute('data-translate-open')) { openTranslator(sel); return; }
  const box = b.dataset.translate ? document.getElementById(b.dataset.translate) : b.closest('.msg, .q');
  openTranslator(sel || (box ? blockText(box) : ''));
});

/* ---------- Avvio ---------- */

if ('speechSynthesis' in window) { speechSynthesis.getVoices(); fillVoices(); } // precarica le voci
loadMaterials();
