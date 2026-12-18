"use strict";

const villaLanguage = { it: "ita", de: "deu", en: "eng" };
const villaActions = new Set(["cards", "quiz", "tutor"]);
let villaOcrLibrary;

function villaSentences(text) {
  const clean = text.replace(/-\n(?=\p{L})/gu, "").replace(/\s+/gu, " ").trim();
  const sentences = typeof Intl.Segmenter === "function"
    ? [...new Intl.Segmenter(uiLocale(), { granularity: "sentence" }).segment(clean)].map(({ segment }) => segment)
    : clean.split(/(?<=[.!?])\s+/);
  return sentences.map((segment) => segment.trim()).filter((value) => value.length > 18).slice(0, 100);
}

function villaMaterial(text, topic) {
  const sentences = villaSentences(text);
  const words = (value) => (value.toLocaleLowerCase(uiLocale()).match(/\p{L}{5,}/gu) ?? []);
  const frequency = new Map();
  for (const word of words(text)) frequency.set(word, (frequency.get(word) ?? 0) + 1);
  const preferred = new Set(words(topic));
  const reference = sentences.map((sentence, index) => {
    const score = [...new Set(words(sentence))].reduce((sum, word) =>
      sum + (preferred.has(word) ? 5 : 0) + Math.min(frequency.get(word) ?? 0, 3), 0);
    return { sentence, index, score: score / Math.sqrt(sentence.length) };
  });
  const selected = reference.sort((a, b) => b.score - a.score)
    .slice(0, 8).sort((a, b) => a.index - b.index);
  const used = new Set();
  const cards = [];
  for (const { sentence } of selected) {
    const terms = sentence.match(/\p{L}{5,}/gu) ?? [];
    const term = terms.filter((value) => !used.has(value.toLowerCase()))
      .sort((a, b) => Number(preferred.has(b.toLowerCase())) - Number(preferred.has(a.toLowerCase()))
        || (frequency.get(b.toLowerCase()) ?? 0) - (frequency.get(a.toLowerCase()) ?? 0)
        || b.length - a.length)[0];
    if (term) {
      used.add(term.toLowerCase());
      cards.push({ question: sentence.replace(term, "____"), answer: term, reference: sentence });
    }
  }
  return { outline: selected.map(({ sentence }) => sentence), cards };
}

function loadVillaOcr() {
  villaOcrLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "vendor/tesseract.min.js";
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => {
      script.remove();
      villaOcrLibrary = undefined;
      reject(new Error("ocr"));
    };
    document.head.append(script);
  });
  return villaOcrLibrary;
}

async function villaOcrJob(signal, run) {
  signal.throwIfAborted();
  let timer;
  let abort;
  try {
    return await Promise.race([
      new Promise((_, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        timer = setTimeout(() => reject(new DOMException("OCR timed out", "TimeoutError")), 45_000);
      }),
      Promise.resolve().then(run),
    ]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

async function villaReadImages(files, language, signal, update) {
  const tesseract = await villaOcrJob(signal, loadVillaOcr);
  let worker;
  let starting = true;
  let rejectStartup;
  const startupError = new Promise((_, reject) => { rejectStartup = reject; });
  try {
    worker = await villaOcrJob(signal, () => Promise.race([
      startupError,
      tesseract.createWorker(language, 1, {
        workerPath: "vendor/tesseract-worker.min.js",
        workerBlobURL: false,
        corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0",
        langPath: `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${language}@1.0.0/4.0.0_best_int`,
        cachePath: "villa-ocr-best-v1",
        errorHandler(error) {
          if (starting) rejectStartup(error);
        },
      }).then((activeWorker) => {
        if (!starting) void activeWorker.terminate();
        return activeWorker;
      }),
    ]));
    starting = false;
    await villaOcrJob(signal, () => worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.AUTO }));
    const pages = [];
    for (const [index, file] of files.entries()) {
      update(index + 1, files.length);
      try {
        const { data } = await villaOcrJob(signal, () => worker.recognize(file, { rotateAuto: true }));
        const text = data.text.trim();
        pages.push(/\p{L}|\p{N}/u.test(text) ? { text, uncertain: data.confidence < 75 } : {});
      } catch (error) {
        signal.throwIfAborted();
        pages.push({});
        if (error?.name === "TimeoutError") {
          while (pages.length < files.length) pages.push({});
          break;
        }
      }
    }
    return pages;
  } finally {
    starting = false;
    await worker?.terminate();
  }
}

function attachVilla() {
  const studioDialog = $("#studio-esame-dialog");
  const studioFrame = $("#studio-esame-frame");
  $("#open-studio-esame").addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!studioFrame.hasAttribute("src")) studioFrame.src = event.currentTarget.href;
    studioDialog.showModal();
  });

  const dialog = $("#study-dialog");
  const picker = $("#study-task");
  const topicInput = $("#study-topic");
  const notesInput = $("#study-notes");
  const imagesInput = $("#study-images");
  const photoLanguage = $("#study-photo-language");
  const transcription = $("#villa-transcription");
  const pageList = $("#villa-pages");
  const result = $("#study-result");
  const output = $("#villa-output");
  const status = $("#villa-status");
  const next = $("#villa-next");
  const submit = $("#villa-run");
  let runController;
  let tasks = [];
  let cards = [];
  let cursor = 0;
  let revealed = false;
  let checking = false;
  let feedback = "";
  let generation = 0;
  const answerForm = $("#villa-answer-form");
  const answerInput = $("#villa-answer");

  function showCard() {
    const card = cards[cursor];
    const question = node("p", "villa-question", card.question);
    const label = node("p", "muted", `${cursor + 1} / ${cards.length}`);
    output.replaceChildren(label, question);
    if (revealed) {
      const answer = node("p", "", card.answer);
      const context = node("p", "muted", card.reference);
      if (feedback) output.append(node("p", "muted", t(feedback)));
      output.append(answer, context);
    }
    answerForm.hidden = !checking || revealed;
    if (!revealed) answerInput.value = "";
    next.textContent = t(!revealed ? "villaReveal" : cursor + 1 === cards.length ? "villaRestart" : "villaNext");
    next.hidden = false;
  }

  $("#open-study").addEventListener("click", () => {
    tasks = allTasks().filter((task) => !task.done)
      .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    picker.replaceChildren(new Option(t("studyNoTask"), ""), ...tasks.map((task, index) =>
      new Option(task.date ? `${task.title} · ${displayDate(task.date)}` : task.title, String(index))));
    if (!imagesInput.files.length) photoLanguage.value = villaLanguage[document.documentElement.lang];
    dialog.showModal();
  });
  picker.addEventListener("change", () => {
    if (picker.value !== "") topicInput.value = tasks[Number(picker.value)].title;
  });
  imagesInput.addEventListener("change", () => {
    $("#study-photo-options").hidden = !imagesInput.files.length;
  });
  dialog.addEventListener("close", () => {
    generation++;
    runController?.abort();
    submit.disabled = false;
    status.textContent = "";
  });
  next.addEventListener("click", () => {
    if (revealed) cursor = (cursor + 1) % cards.length;
    revealed = !revealed;
    feedback = "";
    showCard();
  });
  answerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const normalize = (value) => value.normalize("NFKC").trim().toLocaleLowerCase(uiLocale());
    feedback = normalize(answerInput.value) === normalize(cards[cursor].answer) ? "villaCorrect" : "villaReview";
    revealed = true;
    showCard();
    next.focus();
  });

  $("#study-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const files = Array.from(imagesInput.files);
    const notes = notesInput.value.trim();
    const topic = topicInput.value.trim();
    const mode = $("#study-mode").value;
    if (files.length > 4 || files.some((file) => file.size > 12_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
      status.textContent = t("villaFileLimit");
      return;
    }
    if (!files.length && !notes) {
      status.textContent = t("villaNeedNotes");
      return;
    }
    const current = ++generation;
    runController?.abort();
    runController = new AbortController();
    const { signal } = runController;
    submit.disabled = true;
    result.hidden = true;
    transcription.hidden = true;
    transcription.open = false;
    pageList.replaceChildren();
    next.hidden = true;
    answerForm.hidden = true;
    status.textContent = t(files.length ? "villaOcr" : "villaWorking");
    try {
      let pages = [];
      let ocrFailed = false;
      if (files.length) {
        try {
          pages = await villaReadImages(files, photoLanguage.value, signal, (step, total) => {
            if (generation === current) status.textContent = t("villaOcrProgress", { step, total });
          });
        } catch {
          ocrFailed = true;
        }
      }
      if (generation !== current) return;

      for (const [index, page] of pages.entries()) {
        const section = node("section");
        section.append(node("h4", "", t("villaPage", { page: index + 1 })));
        if (!page.text || page.uncertain) {
          section.append(node("p", "muted", t(page.text ? "villaPageUncertain" : "villaPageUnreadable")));
        }
        if (page.text) section.append(node("p", "villa-text", page.text));
        pageList.append(section);
      }
      transcription.hidden = !pages.length;
      transcription.open = Boolean(pages.length);
      const material = [...pages.map((page) => page.text), notes].filter(Boolean).join("\n\n").slice(0, 20_000);
      const photoStatus = ocrFailed ? "villaOcrUnavailable"
        : pages.some((page) => !page.text) ? "villaPartial" : "";
      if (!material) {
        status.textContent = t(ocrFailed ? "villaOcrUnavailable" : "villaOcrFailed");
        return;
      }
      const local = villaMaterial(material, topic);
      cards = local.cards;
      if (villaActions.has(mode) && cards.length) {
        cursor = 0;
        revealed = false;
        checking = mode !== "cards";
        feedback = "";
        showCard();
      } else {
        const listing = node("ul", "villa-outline");
        const outline = local.outline.length ? local.outline : [material];
        for (const sentence of outline) listing.append(node("li", "", sentence));
        output.replaceChildren(listing);
      }
      result.hidden = false;
      status.textContent = photoStatus ? t(photoStatus) : "";
    } finally {
      if (generation === current) submit.disabled = false;
    }
  });
}
