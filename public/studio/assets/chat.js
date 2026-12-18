/**
 * Villa AI – piccola chat con la mascotte, disponibile in ogni scheda.
 * Usa le utility di app.js ($, api, md, esc, busy, toast).
 */
'use strict';

(() => {
  const SUGGEST = ['Spiegami le frazioni con un esempio', 'Aiutami a ripassare storia', 'Come mi preparo per l\'orale?'];
  const btn = $('#vBtn'), panel = $('#vChat'), log = $('#vLog'), form = $('#vForm'), input = $('#vInput');
  let hist = [], waiting = false, session = 0;

  function render() {
    if (!hist.length) {
      log.innerHTML = `<div class="msg assistant"><p>Ciao, sono Villa AI! Ti aiuto con lo studio: fammi una domanda su qualsiasi materia.</p></div>
        <div class="chips">${SUGGEST.map(s => `<button class="chip" type="button">${esc(s)}</button>`).join('')}</div>`;
      return;
    }
    log.innerHTML = hist.map(m => `<div class="msg ${m.role}">${m.role === 'assistant' ? READ_BTN + (typeof trBtn === 'function' ? trBtn() : '') + md(m.text) : esc(m.text)}</div>`).join('')
      + (waiting ? '<div class="msg assistant muted">Villa AI sta scrivendo…</div>' : '');
    // Risposta nuova: mostra l'inizio; altrimenti il fondo
    const last = log.lastElementChild;
    log.scrollTop = !waiting && hist.at(-1).role === 'assistant' ? last.offsetTop - 60 : log.scrollHeight;
  }

  function toggle(open) {
    panel.classList.toggle('hidden', !open);
    btn.classList.toggle('hidden', open);
    btn.setAttribute('aria-expanded', String(open));
    (open ? input : btn).focus();
  }

  btn.addEventListener('click', () => toggle(true));
  $('#vClose').addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  $('#vNew').addEventListener('click', () => { session++; hist = []; waiting = false; render(); input.focus(); });

  log.addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) { input.value = c.textContent; form.requestSubmit(); }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || waiting) return;
    const mine = session;
    hist.push({ role: 'user', text: q });
    input.value = '';
    waiting = true;
    render();
    try {
      const r = await api('chat.php', { history: hist.slice(-20) });
      if (mine !== session) return; // nel frattempo è iniziata una nuova chat
      hist.push({ role: 'assistant', text: r.reply });
    } catch (err) {
      if (mine !== session) return;
      hist.pop();
      input.value = q; // la domanda non va persa
      toast(err.message);
    }
    waiting = false;
    render();
  });

  render();
})();
