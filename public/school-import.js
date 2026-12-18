"use strict";

const importColumns = {
  title: ["compito", "titolo", "aufgabe", "titel", "task", "title", "summary"],
  date: ["scadenza", "data", "fälligkeit", "datum", "date", "due", "due date"],
  subject: ["materia", "fach", "subject"],
  grade: ["voto", "note", "grade"],
  note: ["note aggiuntive", "notiz", "notes", "description"],
};

function schoolDate(value) {
  if (!value) return "";
  const day = value.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  let normalized = value;
  if (day) normalized = `${day[3]}-${day[2].padStart(2, "0")}-${day[1].padStart(2, "0")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const parsed = dateFromKey(normalized);
  return Number.isFinite(parsed.valueOf()) && dateKey(parsed) === normalized ? normalized : null;
}

function readCsvRows(text, separator) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = !quoted;
    } else if (!quoted && char === separator) {
      row.push(field.trim());
      field = "";
    } else if (!quoted && char === "\n") {
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (quoted) throw new Error("csv");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function readSchoolCsv(text) {
  const firstLine = text.split("\n", 1)[0];
  const separator = firstLine.includes(";") ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const rows = readCsvRows(text, separator);
  if (!rows.length) return [];
  const columns = Object.fromEntries(Object.entries(importColumns)
    .map(([key, choices]) => [key, rows[0].findIndex((value) => choices.includes(value.toLowerCase()))]));
  const header = columns.title >= 0 || columns.grade >= 0;
  if (header) rows.shift();
  if (rows.length > 500) throw new Error("limit");
  return rows.map((row) => {
    const get = (key, fallback) => row[header ? columns[key] : fallback]?.trim() ?? "";
    // Senza intestazione: «Materia;7,5» è un voto (due colonne, la seconda è un numero 0–10)
    // anche «Materia;7,5;24.11.2026» (terza colonna = data del voto, serve a riconoscere i doppioni)
    const gradeRow = !header && (row.length === 2 || (row.length === 3 && schoolDate(row[2].trim()))) && /^\d{1,2}(?:[.,]\d{1,2})?$/.test(row[1].trim());
    if (gradeRow) {
      const grade = Number(row[1].trim().replace(",", "."));
      const subject = row[0].trim();
      const date = row.length === 3 ? schoolDate(row[2].trim()) : "";
      return subject && grade >= 0 && grade <= 10 ? { grade, subject: subject.slice(0, 70), date } : null;
    }
    if (header && columns.grade >= 0 && columns.title < 0) {
      const subject = get("subject");
      const raw = get("grade");
      const grade = Number(raw.replace(",", "."));
      if (!subject || !/^\d{1,2}(?:[.,]\d{1,2})?$/.test(raw) || grade < 0 || grade > 10) return null;
      return { grade, subject: subject.slice(0, 70) };
    }
    const title = get("title", 0);
    const date = schoolDate(get("date", 1));
    if (!title || row.length < 2 || date === null) return null;
    return { title: title.slice(0, 120), date, subject: get("subject", 2).slice(0, 70), note: get("note", 3).slice(0, 500) };
  });
}

function readSchoolCalendar(text) {
  const unescape = (value) => value.replace(/\\([\\,;nN])/g, (_, char) => char.toLowerCase() === "n" ? "\n" : char);
  const items = [];
  let entry;
  for (const line of text.replace(/\n[ \t]/g, "").split("\n")) {
    if (/^BEGIN:(VEVENT|VTODO)$/i.test(line)) {
      entry = {};
      continue;
    }
    if (!entry) continue;
    if (/^END:(VEVENT|VTODO)$/i.test(line)) {
      if (items.length >= 500) throw new Error("limit");
      const raw = entry.DUE || entry.DTSTART || "";
      const day = raw.match(/^(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?$/);
      const date = day ? schoolDate(`${day[1]}-${day[2]}-${day[3]}`) : raw ? null : "";
      if (entry.STATUS !== "CANCELLED" && entry.STATUS !== "COMPLETED") {
        items.push(entry.SUMMARY && date !== null ? {
          title: unescape(entry.SUMMARY).trim().slice(0, 120),
          note: unescape(entry.DESCRIPTION ?? "").slice(0, 500),
          subject: "",
          date,
          externalId: entry.UID ? `${entry.UID.slice(0, 240)}:${entry["RECURRENCE-ID"] ?? ""}` : "",
        } : null);
      }
      entry = undefined;
      continue;
    }
    const offset = line.indexOf(":");
    if (offset > 0) {
      const key = line.slice(0, offset).split(";", 1)[0].toUpperCase();
      if (["SUMMARY", "DESCRIPTION", "DUE", "DTSTART", "STATUS", "UID", "RECURRENCE-ID"].includes(key)) entry[key] = line.slice(offset + 1);
    }
  }
  return items;
}

// Testo normalizzato per riconoscere lo stesso compito letto in modi un po' diversi (maiuscole, punteggiatura, troncature)
function looseText(value) {
  return String(value ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 28);
}

function importIntoPlanner(rows, source, planner, classroomTasks) {
  let tasks = 0;
  let grades = 0;
  let skipped = 0;
  // Compito già presente = stessa scadenza e testo simile (qualunque origine: manuale, ClasseViva, Classroom, screenshot)
  const identity = (task) => [looseText(task.title), task.date ?? ""].join("\u0000");
  const existing = new Set([...planner.tasks, ...classroomTasks].map(identity));
  const occurrences = new Map();
  const gradeIds = new Set(planner.grades.map((row) => row.importKey));
  const usedUndated = new Set(); // voti senza data già «abbinati» in questo import
  for (const row of rows) {
    if (!row || (typeof row.grade !== "number" && !row.title)) {
      skipped++;
    } else if (typeof row.grade === "number") {
      const subjectKey = row.subject.trim().toLowerCase().replace(/\s+/g, " ");
      if (row.date) {
        // Voto con data: doppione se esiste lo stesso voto con la stessa data, oppure lo stesso voto senza data (importato prima)
        const sameDated = planner.grades.find((item) => item.subject.trim().toLowerCase().replace(/\s+/g, " ") === subjectKey && item.value === row.grade && item.date === row.date);
        if (sameDated) { skipped++; continue; }
        const undated = planner.grades.find((item) => !item.date && !usedUndated.has(item.id)
          && item.subject.trim().toLowerCase().replace(/\s+/g, " ") === subjectKey && item.value === row.grade);
        if (undated) { undated.date = row.date; usedUndated.add(undated.id); skipped++; continue; }
        planner.grades.push({ value: row.grade, subject: row.subject, id: createId(), date: row.date, importKey: `${subjectKey}:${row.grade}:${row.date}` });
        grades++;
        continue;
      }
      const label = `${subjectKey}:${row.grade}`;
      const count = (occurrences.get(label) ?? 0) + 1;
      occurrences.set(label, count);
      // stesso voto già presente (con o senza data, da qualsiasi import): conta le occorrenze
      const present = planner.grades.filter((item) => item.subject.trim().toLowerCase().replace(/\s+/g, " ") === subjectKey && item.value === row.grade).length;
      if (count <= present) skipped++;
      else {
        planner.grades.push({ value: row.grade, subject: row.subject, id: createId(), importKey: `${source}:${label}:${count}` });
        grades++;
      }
    } else {
      const task = { ...row, source, done: false, reminder: "" };
      const key = identity(task);
      const index = row.externalId ? planner.tasks.findIndex((item) => item.source === source && item.externalId === row.externalId) : -1;
      if (index >= 0) {
        const previous = planner.tasks[index];
        planner.tasks[index] = { ...previous, ...row };
        existing.add(key);
        tasks++;
      } else if (existing.has(key)) {
        skipped++;
      } else {
        existing.add(key);
        planner.tasks.push({ ...task, id: createId() });
        tasks++;
      }
    }
  }
  return { tasks, grades, skipped };
}

function csvField(value) {
  const text = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
  return /[;"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function readPdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { mime: "application/pdf", data: btoa(binary) };
}

// Riduce la foto (max 1600 px, JPEG) prima dell'invio: più veloce e meno costosa da leggere.
async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  // Sfondo bianco: le parti trasparenti dei PNG diventerebbero nere nel JPEG e il testo scuro sparirebbe
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { mime: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
}

function attachSchoolImport() {
  const dialog = $("#school-import");
  const form = $("#school-import-form");
  const feedback = $("#school-import-result");
  let source = "manual";

  document.querySelectorAll("[data-import]").forEach((button) => {
    button.addEventListener("click", () => {
      source = button.dataset.import;
      form.reset();
      feedback.textContent = "";
      connections.close();
      dialog.showModal();
    });
  });
  // Screenshot → compiti e voti letti dall'AI (api/ai.php, azione read_tasks) → righe da controllare nel riquadro
  const shot = $("#school-import-shot");
  const read = $("#school-import-read");
  let pasted = null;
  shot.addEventListener("change", () => { pasted = null; });
  // Ctrl+V (o Incolla sul telefono) di uno screenshot nella finestra: lo legge subito
  dialog.addEventListener("paste", (event) => {
    const item = [...(event.clipboardData?.items || [])].find((entry) => entry.kind === "file" && entry.type.startsWith("image/"));
    if (!item) return; // testo normale: lo incolla nel riquadro come sempre
    event.preventDefault();
    pasted = item.getAsFile();
    shot.value = "";
    feedback.textContent = t("importShotPasted");
    read.click();
  });
  read.addEventListener("click", async () => {
    const image = shot.files[0] || pasted;
    if (!image) { feedback.textContent = t("importShotPick"); return; }
    read.disabled = true;
    feedback.textContent = t("importShotWorking");
    try {
      if (image.size > 6 * 1024 * 1024) throw new Error(t("importShotLarge"));
      const { mime, data } = image.type === "application/pdf" ? await readPdf(image) : await shrinkImage(image);
      const response = await fetch("api/ai.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "read_tasks", mime, data, today: dateKey() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "");
      const lines = [
        ...(result.tasks || []).map((task) => [task.title, task.date ? task.date.split("-").reverse().join(".") : "", task.subject].map(csvField).join(";")),
        ...(result.grades || []).map((grade) => [grade.subject, String(grade.grade).replace(".", ","), grade.date ? grade.date.split("-").reverse().join(".") : ""].filter((v, i) => i < 2 || v).map(csvField).join(";")),
      ];
      if (!lines.length) { feedback.textContent = t("importShotNone"); return; }
      const text = $("#school-import-text");
      text.value = lines.join("\n"); // ogni screenshot sostituisce le righe lette prima
      shot.value = "";
      pasted = null;
      feedback.textContent = t("importShotDone", { count: lines.length });
    } catch (error) {
      feedback.textContent = error.message || t("importInvalid");
    } finally {
      read.disabled = false;
    }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = $("#school-import-file").files[0];
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      if (file && file.size > 200_000) throw new Error("limit");
      const raw = (file ? await file.text() : $("#school-import-text").value).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
      if (!raw || raw.length > 200_000) throw new Error("empty");
      const rows = /^BEGIN:VCALENDAR/i.test(raw) ? readSchoolCalendar(raw) : readSchoolCsv(raw);
      const counts = importIntoPlanner(rows, source, state, remoteTasks);
      if (counts.tasks || counts.grades) {
        saveState();
        filter = "all";
        render();
        feedback.textContent = t("importResult", counts);
        // Importato: svuota file e righe, così non restano dati vecchi per il prossimo import
        $("#school-import-file").value = "";
        $("#school-import-text").value = "";
        shot.value = "";
        pasted = null;
      } else feedback.textContent = t("importNoRows", counts);
    } catch {
      feedback.textContent = t("importInvalid");
    } finally {
      submit.disabled = false;
    }
  });
}
