/**
 * Villa Studio – tastiera di simboli matematici.
 * Aggiunge un pulsante «√x» ai campi in cui lo studente scrive (domande, esercizi, esame, appunti, Villa AI),
 * anche a quelli creati dopo il caricamento. I simboli sono testo semplice (√100, x²), mai LaTeX.
 * Autonomo: di app.js/i18n.js usa solo appLang().
 */
'use strict';

(() => {
  const FIELDS = '#learnInput, #vInput, #oralText, #matText, #pracArea textarea, #examArea textarea';

  // Un simbolo è una stringa oppure [etichetta, testo inserito, nome]. Nel testo «|» è la posizione del
  // cursore; se c'è del testo selezionato, prende quel posto: 100 → √(100).
  const MAIN = [['x²', '²', 'squared'], ['x³', '³', 'cubed'], ['√', '√', 'root'], ['√( )', '√(|)', 'rootOf'], ['∛', '∛', 'cubeRoot'],
    ['a/b', '(|)/()', 'fraction'], '×', ':', '±', '=', '≠', '≤', '≥', '≈', 'π', '°', ['( )', '(|)', 'brackets']];
  const MORE = {
    powers: ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '⁻', '⁺', 'ⁿ', '₁', '₂', '₃'],
    fractions: ['½', '⅓', '⅔', '¼', '¾', '⅕', '⅛', '%', '÷', '·', '−', '<', '>', '∞'],
    geometry: ['□', '△', '○', '∠', '⊥', '∥', 'α', 'β', 'γ', 'Δ', '→', '⇒'],
    sets: ['∈', '∉', '⊂', '∪', '∩', '∅'],
  };
  const TEXT = {
    it: { open: 'Simboli matematici', more: 'Altri simboli', less: 'Meno simboli', powers: 'Potenze e indici', fractions: 'Frazioni e operazioni',
      geometry: 'Geometria', sets: 'Insiemi', squared: 'al quadrato', cubed: 'al cubo', root: 'radice quadrata',
      rootOf: 'radice di un\'espressione', cubeRoot: 'radice cubica', fraction: 'frazione', brackets: 'parentesi' },
    de: { open: 'Mathematische Symbole', more: 'Weitere Symbole', less: 'Weniger Symbole', powers: 'Potenzen und Indizes', fractions: 'Brüche und Rechenzeichen',
      geometry: 'Geometrie', sets: 'Mengen', squared: 'hoch zwei', cubed: 'hoch drei', root: 'Quadratwurzel',
      rootOf: 'Wurzel eines Ausdrucks', cubeRoot: 'Kubikwurzel', fraction: 'Bruch', brackets: 'Klammern' },
    en: { open: 'Maths symbols', more: 'More symbols', less: 'Fewer symbols', powers: 'Powers and indices', fractions: 'Fractions and operations',
      geometry: 'Geometry', sets: 'Sets', squared: 'squared', cubed: 'cubed', root: 'square root',
      rootOf: 'root of an expression', cubeRoot: 'cube root', fraction: 'fraction', brackets: 'brackets' },
  };
  const t = key => (TEXT[appLang()] || TEXT.it)[key];

  let field = null, toggle = null, expanded = false;
  const panel = document.createElement('div');
  panel.id = 'mathPanel';
  panel.className = 'math-panel';
  panel.setAttribute('role', 'group');

  function button(className, label, name) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = className; b.textContent = label;
    if (name) { b.title = name; b.setAttribute('aria-label', name); }
    return b;
  }

  function keys(list) {
    const row = document.createElement('div');
    row.className = 'math-keys';
    for (const k of list) {
      const [label, text, name] = Array.isArray(k) ? k : [k, k];
      const b = button('math-key', label, name && t(name));
      b.dataset.insert = text;
      row.append(b);
    }
    return row;
  }

  function render() {
    panel.setAttribute('aria-label', t('open'));
    const more = button('btn ghost small math-more', t(expanded ? 'less' : 'more'));
    more.setAttribute('aria-expanded', String(expanded));
    panel.replaceChildren(keys(MAIN));
    if (expanded) {
      for (const [group, list] of Object.entries(MORE)) {
        const title = document.createElement('p');
        title.className = 'muted small'; title.textContent = t(group);
        panel.append(title, keys(list));
      }
    }
    panel.append(more);
  }

  /** Inserisce il simbolo al posto del cursore. */
  function insert(template) {
    const start = field.selectionStart, selected = field.value.slice(start, field.selectionEnd);
    const caret = template.indexOf('|');
    const text = caret < 0 ? template : template.replace('|', () => selected);
    field.focus();
    // execCommand conserva «Annulla» (Ctrl+Z) e rispetta maxlength; altrimenti inserimento diretto
    if (!document.execCommand('insertText', false, text)) {
      const room = field.maxLength < 0 ? Infinity : field.maxLength - field.value.length + selected.length;
      if (text.length > room) return;
      field.setRangeText(text, start, field.selectionEnd, 'end');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    // Radice, frazione e parentesi: il cursore va dentro, o dopo il testo che era selezionato
    if (caret >= 0) {
      const pos = Math.min(start + caret + selected.length, field.value.length);
      field.setSelectionRange(pos, pos);
    }
  }

  function close() {
    panel.remove();
    toggle?.setAttribute('aria-expanded', 'false');
    field = toggle = null;
  }

  function open(target, btn) {
    close();
    field = target; toggle = btn;
    render();
    btn.setAttribute('aria-expanded', 'true');
    // Nelle barre di chat il pannello sta sopra il campo, altrove subito sotto
    if (field.form?.contains(btn)) field.form.prepend(panel); else field.after(panel);
    field.focus();
  }

  // Il clic non deve togliere il cursore dal campo (e chiudere la tastiera del telefono)
  document.addEventListener('mousedown', e => { if (e.target.closest('.math-panel, .math-btn')) e.preventDefault(); });

  panel.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !field) return;
    if (b.dataset.insert) { insert(b.dataset.insert); return; }
    expanded = !expanded;
    render();
    panel.querySelector('.math-more').focus({ preventScroll: true });
  });

  function addButton(target) {
    target.dataset.math = '1';
    const btn = button('btn math-btn', '√x', t('open'));
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => { if (field === target && panel.isConnected) close(); else open(target, btn); });
    if (target.tagName === 'INPUT') { target.after(btn); return; }
    const mic = target.parentElement.querySelector(`[data-mic="${target.id}"]`);
    if (mic) { mic.after(btn); return; }
    const row = document.createElement('div');
    row.className = 'math-row';
    row.append(btn);
    target.after(row);
  }

  const scan = () => document.querySelectorAll(FIELDS).forEach(f => { if (!f.dataset.math) addButton(f); });
  scan();
  // Esercizi ed esami vengono creati dopo: il pulsante si aggiunge appena compare il campo
  for (const id of ['pracArea', 'examArea']) {
    new MutationObserver(scan).observe(document.getElementById(id), { childList: true, subtree: true });
  }

  // Cambio di lingua in VillaClass
  document.addEventListener('villa:lang', () => {
    document.querySelectorAll('.math-btn').forEach(b => { b.title = t('open'); b.setAttribute('aria-label', t('open')); });
    if (panel.isConnected) render();
  });
})();
