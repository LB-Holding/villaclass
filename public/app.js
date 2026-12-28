"use strict";

const $ = (selector) => document.querySelector(selector);
const cacheKeyPrefix = "villaclass:agenda";
const agendaEndpoint = "api/agenda.php";
let stateKey = "";
let serverRevision = 0;
let syncTimer;
let syncing = false;
let syncAgain = false;
let dirty = false;
const sources = { classe: "ClasseViva", classroom: "Google Classroom", gmail: "Gmail" };
const connections = $("#connections-dialog");
const grades = $("#grade-dialog");
const taskDialog = $("#task-dialog");
const reminderDialog = $("#reminder-dialog");
const taskForm = $("#task-form");
const languageKey = "villaclass:lang";
let state = { name: "", language: deviceLanguage(), opening: true, tasks: [], grades: [] };
let filter = "all";
let editingId;
let selectingReminder = false;
let remoteTasks = Array.isArray(state.classroomTasks) ? state.classroomTasks : [];
let remoteMail = null;
let googleStatus = "";
let googleRequest = 0;
let connectionView = "all";
let dismissedDate = "";
let openedMenu;
let toastTimer;
let renderedToday;
let reading = false;

// Ultima lingua usata su questo dispositivo, altrimenti quella del browser (serve prima dell'accesso).
function deviceLanguage() {
  let saved = "";
  try { saved = localStorage.getItem(languageKey) || ""; } catch { /* storage disattivato */ }
  if (Object.hasOwn(languages, saved)) return saved;
  const browser = navigator.language.slice(0, 2).toLowerCase();
  return Object.hasOwn(languages, browser) ? browser : "it";
}

// Ricorda la lingua: la legge anche Villa Studio, che si aggiorna da solo quando cambia.
function rememberLanguage() {
  try { localStorage.setItem(languageKey, state.language); } catch { /* storage disattivato */ }
}

function chooseLanguage(language) {
  state.language = language;
  rememberLanguage();
  if (activeAccount) {
    activeAccount.language = language;
    saveState();
    requestAccount({ action: "set_language", language }).catch(() => notify("syncError"));
  }
  translate();
}

function emptyState() {
  return { name: "", language: state.language || "it", opening: true, tasks: [], grades: [] };
}

function validState(saved) {
  return Array.isArray(saved?.tasks) && Array.isArray(saved?.grades);
}

// Copia locale (solo per mostrare subito l'agenda); i dati validi sono quelli sul server.
function readState() {
  if (!stateKey) return emptyState();
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    if (validState(saved?.state)) {
      serverRevision = Number(saved.revision) || 0;
      return { ...saved.state, name: activeAccount?.name || "" };
    }
  } catch {
    // Il browser può bloccare lo storage: l'agenda arriva comunque dal server.
  }
  return { ...emptyState(), name: activeAccount?.name || "" };
}

function cacheState() {
  if (!stateKey) return;
  try {
    localStorage.setItem(stateKey, JSON.stringify({ state: serverCopy(), revision: serverRevision }));
  } catch {
    // Nessuna copia locale: non è un problema.
  }
}

function adoptServerState(data, account) {
  serverRevision = data.revision;
  // La lingua è quella dell'account, non quella (forse vecchia) salvata nell'agenda.
  state = { ...data.state, name: account.name, language: account.language || data.state.language };
  remoteTasks = Array.isArray(state.classroomTasks) ? state.classroomTasks : [];
  cacheState();
  translate();
}

function serverCopy() {
  const { name, ...data } = state;
  return data;
}

async function agendaRequest(body) {
  const response = await fetch(agendaEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await response.json(); } catch { /* risposta non JSON */ }
  return { status: response.status, data };
}

async function pushState() {
  if (!activeAccount) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  const sentFor = activeAccount.id;
  dirty = false;
  try {
    const { status, data } = await agendaRequest({ action: "save", state: serverCopy(), revision: serverRevision });
    if (activeAccount?.id !== sentFor) return;
    if (status === 200) {
      serverRevision = data.revision;
      cacheState();
    } else if (status === 409 && validState(data.state)) {
      // Modificata nel frattempo su un altro dispositivo: vale la versione del server.
      syncAgain = false;
      adoptServerState(data, activeAccount);
      notify("syncConflict");
    } else if (status === 401) {
      dirty = true;
      notify("syncSignedOut");
      window.dispatchEvent(new Event("villa:session-lost"));
    } else {
      dirty = true;
      notify("syncError");
    }
  } catch {
    dirty = true;
    notify("syncError");
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; pushState(); }
  }
}

function saveState(message) {
  dirty = true;
  cacheState();
  if (message) notify(message);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushState, 400);
}

async function pullState() {
  if (!activeAccount) return;
  const account = activeAccount;
  try {
    const { status, data } = await agendaRequest({ action: "load" });
    if (activeAccount?.id !== account.id) return;
    if (status === 401) {
      window.dispatchEvent(new Event("villa:session-lost"));
      return;
    }
    if (status !== 200) return;
    if (dirty || syncing) {
      // Modifiche locali non ancora salvate: prima le invia (il server segnala eventuali conflitti).
      pushState();
    } else if (validState(data.state)) {
      if (data.revision !== serverRevision) adoptServerState(data, account);
    } else {
      // Primo accesso: il server è vuoto, salva l'agenda attuale (anche vuota).
      serverRevision = 0;
      await pushState();
    }
  } catch {
    // Offline: resta la copia locale.
  }
}

async function switchAccountState(account) {
  clearTimeout(syncTimer);
  dirty = false;
  if (!account && stateKey) {
    try { localStorage.removeItem(stateKey); } catch { /* niente da togliere */ }
  }
  stateKey = account ? `${cacheKeyPrefix}:${account.id}` : "";
  serverRevision = 0;
  state = readState();
  googleRequest++;
  forgetGoogleTokens();
  remoteTasks = Array.isArray(state.classroomTasks) ? state.classroomTasks : [];
  remoteMail = null;
  googleStatus = "";
  $("#teacher-form").reset();
  dismissedDate = "";
  filter = "all";
  for (const dialog of document.querySelectorAll("dialog[open]:not(#account-dialog)")) dialog.close();
  $("#open-villa-account").hidden = !account;
  if (account?.language) state.language = account.language;
  if (account) rememberLanguage();
  translate();
  await pullState();
  if (!account || activeAccount?.id !== account.id) return;
  // La lingua predefinita dell'account vale più di quella salvata nell'agenda.
  if (activeAccount.language && activeAccount.language !== state.language) {
    state.language = activeAccount.language;
    saveState();
    translate();
  }
  if (!activeAccount.language && serverRevision) {
    // Account creato prima delle lingue predefinite: vale quella già usata nell'agenda.
    activeAccount.language = state.language;
    requestAccount({ action: "set_language", language: state.language }).catch(() => {});
  }
  rememberLanguage();
}

function node(tag, className, value) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value !== undefined) item.textContent = value;
  return item;
}

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

function notify(key) {
  const toast = $("#toast");
  const dialog = $("dialog[open]");
  (dialog || document.body).append(toast);
  toast.textContent = t(key);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function dateFromKey(key) {
  return new Date(`${key}T12:00:00`);
}
function daysAhead(num, date = new Date()) {
  const shifted = new Date(date);
  shifted.setDate(date.getDate() + num);
  return shifted;
}
function dateLabel(date, options) {
  return new Intl.DateTimeFormat(uiLocale(), options).format(date);
}
function displayDate(key) {
  if (key === dateKey()) return t("today");
  if (key === dateKey(daysAhead(1))) return t("tomorrow");
  return dateLabel(dateFromKey(key), { day: "numeric", month: "short" });
}
function displayNumber(value) {
  return new Intl.NumberFormat(uiLocale(), { maximumFractionDigits: 2 }).format(value);
}

function translate() {
  const language = Object.hasOwn(languages, state.language) ? state.language : "it";
  document.documentElement.lang = language;
  document.title = `VillaClass – ${t("overview")}`;
  $("#language").value = language;
  $("#account-language").value = language;
  document.querySelectorAll("[data-t]").forEach((item) => { item.textContent = t(item.dataset.t); });
  document.querySelectorAll("[data-aria]").forEach((item) => { item.setAttribute("aria-label", t(item.dataset.aria)); });
  document.querySelectorAll("[data-placeholder]").forEach((item) => { item.placeholder = t(item.dataset.placeholder); });
  if (reading) $("#speak-today span").textContent = t("stopReading");
  render();
}

function closeTaskMenu(returnFocus = false) {
  if (!openedMenu) return;
  const { panel, trigger } = openedMenu;
  panel.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  if (returnFocus) trigger.focus();
  openedMenu = undefined;
}

function taskRow(task, horizon) {
  const li = node("li", `task-row${task.done ? " is-done" : ""}`);
  const check = node(task.remote ? "span" : "button", "task-check");
  check.setAttribute("aria-pressed", String(task.done));
  check.setAttribute("aria-label", t("taskCheck", { title: task.title }));
  check.append(icon("check"));
  if (!task.remote) {
    check.type = "button";
    check.id = `check-${task.id}`;
    check.addEventListener("click", () => {
      task.done = !task.done;
      saveState();
      render();
      (document.getElementById(check.id) ?? $("[data-filter][aria-pressed=true]")).focus();
    });
  } else {
    check.removeAttribute("aria-pressed");
    check.removeAttribute("aria-label");
    check.classList.toggle("remote-complete", task.done);
    check.setAttribute("aria-hidden", "true");
  }
  const main = node("div", "task-content");
  main.append(node("p", "task-title", task.title));
  if (task.subject || task.source !== "manual") {
    const metadata = node("p", "task-meta");
    if (task.subject) metadata.append(node("span", `subject tone-${task.subject.toLowerCase().codePointAt(0) % 4}`, task.subject));
    if (sources[task.source]) metadata.append(node("span", "", sources[task.source]));
    main.append(metadata);
  }
  if (task.note) main.append(node("p", "task-note", task.note));
  li.append(check, main);
  if (task.date) {
    const due = node("time", "task-date", displayDate(task.date));
    due.dateTime = task.date;
    due.classList.toggle("urgent", !task.done && task.date <= horizon);
    li.append(due);
  }
  if (task.remote) {
    if (task.url) {
      const link = node("a", "icon-button");
      link.href = task.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", t("readClassroom"));
      link.append(icon("external"));
      li.append(link);
    }
    return li;
  }
  const trigger = node("button", "icon-button");
  trigger.type = "button";
  trigger.setAttribute("aria-label", t("taskMenu", { title: task.title }));
  trigger.setAttribute("aria-expanded", "false");
  trigger.append(icon("more"));
  const panel = node("div", "task-menu");
  panel.hidden = true;
  const actions = [
    ["edit", "edit", () => editTask(task)],
    ["trash", "delete", () => {
      if (!confirm(t("confirmDelete", { title: task.title }))) return;
      state.tasks = state.tasks.filter((item) => item.id !== task.id);
      saveState();
      render();
      $(".add-row").focus();
    }],
  ];
  if (!task.done) actions.splice(1, 0, ["bell", "chatgptReminder", () => taskReminder(task)]);
  for (const [image, label, action] of actions) {
    const button = node("button", "", t(label));
    button.type = "button";
    button.prepend(icon(image));
    button.addEventListener("click", () => { closeTaskMenu(true); action(); });
    panel.append(button);
  }
  trigger.addEventListener("click", () => {
    const wasOpen = !panel.hidden;
    closeTaskMenu();
    if (wasOpen) return;
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    openedMenu = { panel, trigger };
  });
  li.append(trigger, panel);
  return li;
}

function allTasks() {
  return [...state.tasks, ...remoteTasks];
}

function renderAgenda(upcoming, today) {
  const container = $("#agenda-list");
  container.replaceChildren();
  if (!upcoming.length) {
    container.append(node("p", "muted", t("noDue")));
    return;
  }
  const groups = new Map();
  for (const task of upcoming) {
    const day = task.date < today ? "overdue" : task.date;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(task);
  }
  for (const [day, tasks] of groups) {
    const group = node("div", "agenda-group");
    group.append(node("h3", "", day === "overdue" ? t("overdue") : displayDate(day)));
    const list = node("ul", "plain-list");
    for (const task of tasks) list.append(node("li", "", task.subject ? `${task.title} · ${task.subject}` : task.title));
    group.append(list);
    container.append(group);
  }
}

function subjectKey(subject) {
  return subject.trim().toLowerCase().replace(/\s+/g, " ");
}

function displayAverage(value) {
  return new Intl.NumberFormat(uiLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

// Media come ClasseViva: prima la media di ogni materia, poi la media delle medie.
function gradeSummary(grades) {
  const groups = new Map();
  for (const grade of grades) {
    const key = subjectKey(grade.subject);
    if (!groups.has(key)) groups.set(key, { subject: grade.subject.trim(), grades: [] });
    groups.get(key).grades.push(grade);
  }
  const subjects = [...groups.values()]
    .map((group) => ({ ...group, average: group.grades.reduce((sum, item) => sum + item.value, 0) / group.grades.length }))
    .sort((a, b) => a.subject.localeCompare(b.subject, uiLocale()));
  const average = subjects.length ? subjects.reduce((sum, item) => sum + item.average, 0) / subjects.length : null;
  return { subjects, average };
}

function renderGrades() {
  const { subjects, average } = gradeSummary(state.grades);
  $("#grade-average").textContent = average === null ? "–" : `${displayAverage(average)} / 10`;
  const list = $("#grade-list");
  list.replaceChildren();
  if (!subjects.length) {
    list.append(node("li", "muted", t("noGrades")));
    return;
  }
  const total = node("li", "grade-total");
  total.append(node("span", "", t("gradeOverall", { count: subjects.length })), node("strong", average < 6 ? "grade-low" : "", displayAverage(average)));
  list.append(total);
  for (const group of subjects) {
    const head = node("li", "grade-subject");
    head.append(
      node("span", "", `${group.subject} · ${t(group.grades.length === 1 ? "gradeCountOne" : "gradeCount", { count: group.grades.length })}`),
      node("strong", group.average < 6 ? "grade-low" : "", displayAverage(group.average)),
    );
    list.append(head);
    const chips = node("li", "grade-chips");
    for (const grade of group.grades) {
      const chip = node("span", grade.value < 6 ? "grade-chip grade-low" : "grade-chip", displayNumber(grade.value));
      const remove = node("button", "grade-chip-remove", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", `${t("delete")} ${grade.subject} ${displayNumber(grade.value)}`);
      remove.addEventListener("click", () => {
        state.grades = state.grades.filter((item) => item.id !== grade.id);
        saveState();
        renderGrades();
        $("#grade-subject").focus();
      });
      chip.append(remove);
      chips.append(chip);
    }
    list.append(chips);
  }
}

function renderCheckIn() {
  const now = new Date();
  const weekday = now.getDay();
  $("#opening-reminder").checked = state.opening !== false;
  $("#opening-notice").hidden = state.opening === false || !weekday || weekday === 6 || dismissedDate === dateKey(now);
  const due = state.tasks.filter((task) => !task.done && task.reminder && new Date(task.reminder) <= now);
  $("#due-notices").hidden = !due.length;
  $("#due-list").replaceChildren(...due.map((task) => node("li", "", task.title)));
}

function render() {
  closeTaskMenu();
  const today = dateKey();
  const horizon = dateKey(daysAhead(6));
  renderedToday = today;
  $("#today-label").dateTime = today;
  $("#today-label").textContent = dateLabel(dateFromKey(today), { dateStyle: "full" });
  $("#greeting").textContent = state.name ? t("greeting", { name: state.name }) : t("heroStart");
  // Con l'accesso solo il saluto («Ciao, Ryan!»); senza accesso «La scuola sotto controllo.»
  $("#hero-line").hidden = Boolean(state.name);
  const sorted = allTasks().sort((a, b) => Number(a.done) - Number(b.done)
    || (a.date || "9999").localeCompare(b.date || "9999")
    || a.title.localeCompare(b.title, uiLocale()));
  const open = sorted.filter((task) => !task.done);
  const soon = open.filter((task) => task.date && task.date <= horizon);
  const done = sorted.filter((task) => task.done);
  $("#count-open").textContent = open.length;
  $("#count-soon").textContent = soon.length;
  for (const key of ["view", "filter"]) {
    document.querySelectorAll(`[data-${key}]`).forEach((item) => item.setAttribute("aria-pressed", String(filter === item.dataset[key])));
  }
  const visible = { all: sorted, open, soon, done }[filter];
  const empty = { all: "noTasks", open: "noOpen", soon: "noDue", done: "noDone" };
  $("#task-list").replaceChildren(...(visible.length
    ? visible.map((task) => taskRow(task, horizon))
    : [node("li", "empty", t(empty[filter]))]));
  renderAgenda(soon, today);
  renderGrades();
  renderCheckIn();
  renderGoogle();
}

function showConnections(view) {
  connectionView = view;
  $("#connections-title").textContent = t(view === "classe" ? "askClasse" : view === "google" ? "askGoogle" : "wantToConnect");
  $("#google-option").hidden = view === "classe";
  $("#classe-option").hidden = view === "google";
  if (!connections.open) connections.showModal();
}

function editTask(task, reminder = false) {
  editingId = task?.id;
  selectingReminder = reminder;
  taskForm.reset();
  $("#task-title").setCustomValidity("");
  if (task) {
    for (const key of ["title", "subject", "source", "date", "reminder", "note"]) {
      taskForm.elements.namedItem(key).value = task[key] || "";
    }
  }
  $("#task-dialog-title").textContent = t(reminder ? "chooseReminder" : task ? "editTask" : "newTask");
  taskDialog.showModal();
  $(reminder ? "#task-reminder" : "#task-title").focus();
}

function createId() {
  return crypto.randomUUID();
}

function saveTask(event) {
  event.preventDefault();
  const { title, subject, note, ...form } = Object.fromEntries(new FormData(taskForm));
  if (!title.trim()) {
    $("#task-title").setCustomValidity(t("taskTitle"));
    $("#task-title").reportValidity();
    return;
  }
  const previous = state.tasks.find((task) => task.id === editingId);
  const task = { ...form, title: title.trim(), subject: subject.trim(), note: note.trim(), id: previous?.id ?? createId(), done: previous?.done ?? false };
  if (previous) state.tasks = state.tasks.map((item) => item.id === task.id ? task : item);
  else state.tasks.push(task);
  taskDialog.close();
  filter = "all";
  saveState("stored");
  render();
  if (selectingReminder && task.reminder && new Date(task.reminder) > new Date()) taskReminder(task);
}

function taskReminder(task) {
  const time = new Date(task.reminder);
  if (!task.reminder || time <= new Date()) {
    editTask(task, true);
    return;
  }
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const prompt = t("reminderRequest", {
    time: dateLabel(time, { dateStyle: "long", timeStyle: "short" }),
    zone,
    task: task.subject ? `${task.subject} – ${task.title}` : task.title,
  });
  openReminder(prompt);
}

function openReminder(prompt) {
  $("#reminder-dialog-title").textContent = t(prompt ? "chatgptReminder" : "setReminders");
  $("#reminder-instructions").hidden = Boolean(prompt);
  $("#prompt-section").hidden = !prompt;
  $("#reminder-prompt").value = prompt ?? "";
  reminderDialog.showModal();
}

function readToday() {
  const control = $("#speak-today span");
  const speech = window.speechSynthesis;
  if (reading && speech) {
    speech.cancel();
    reading = false;
    control.textContent = t("readToday");
    return;
  }
  const today = dateKey();
  const tasks = allTasks().filter((task) => !task.done && task.date === today)
    .map((task) => task.subject ? `${task.subject}, ${task.title}` : task.title);
  const summary = tasks.length ? t("todaySpeech", { tasks: tasks.join(". ") }) : t("noTodaySpeech");
  if (!speech || !("SpeechSynthesisUtterance" in window)) {
    showSummary(summary);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(summary);
  utterance.lang = uiLocale();
  utterance.onend = () => { reading = false; control.textContent = t("readToday"); };
  utterance.onerror = (error) => {
    utterance.onend();
    if (!["canceled", "interrupted"].includes(error.error)) showSummary(summary);
  };
  reading = true;
  control.textContent = t("stopReading");
  speech.speak(utterance);
}

function showSummary(summary) {
  const toast = $("#toast");
  document.body.append(toast);
  toast.textContent = summary;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
}

function calendarEscape(value) {
  return value.replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
}

function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  let length = 0;
  let folded = "";
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (length + bytes > 75) {
      folded += "\r\n ";
      length = 1;
    }
    length += bytes;
    folded += character;
  }
  return folded;
}

function exportCalendar() {
  const tasks = allTasks().filter((task) => !task.done && task.date);
  if (!tasks.length) {
    notify("emptyExport");
    return;
  }
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const events = tasks.flatMap((task) => [
    "BEGIN:VEVENT",
    `UID:${encodeURIComponent(task.id)}@pausenplan.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${task.date.replaceAll("-", "")}`,
    `DTEND;VALUE=DATE:${dateKey(daysAhead(1, dateFromKey(task.date))).replaceAll("-", "")}`,
    `SUMMARY:${calendarEscape(task.subject ? `${task.subject} – ${task.title}` : task.title)}`,
    `DESCRIPTION:${calendarEscape(task.note || "")}`,
    "END:VEVENT",
  ]);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VillaClass//Agenda//IT", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR", ""];
  const url = URL.createObjectURL(new Blob([lines.map(foldCalendarLine).join("\r\n")], { type: "text/calendar;charset=utf-8" }));
  const link = node("a");
  link.href = url;
  link.download = "villaclass.ics";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function renderGoogle() {
  const enabled = Boolean(schoolConfig.googleClientId);
  $("#google-setup").hidden = enabled;
  $("#connect-classroom").hidden = !enabled;
  $("#teacher-form").hidden = !enabled || !schoolConfig.gmailEnabled;
  $("#disconnect-google").hidden = !enabled || (!googleStatus && !remoteTasks.length && !remoteMail);
  $("#google-status").textContent = googleStatus ? t(googleStatus) : "";
  $("#connect-classroom").disabled = googleStatus === "googleLoading";
  $("#teacher-form button").disabled = googleStatus === "googleLoading";
  $("#teacher-card").hidden = remoteMail === null;
  if (remoteMail) {
    const messages = remoteMail.map((mail) => {
      const row = node("li", "mail-row");
      row.append(node("strong", "", mail.title || t("unknownMail")), node("small", "", mail.from));
      return row;
    });
    $("#teacher-list").replaceChildren(...(messages.length ? messages : [node("li", "muted", t("noMail"))]));
  } else {
    $("#teacher-list").replaceChildren();
  }
}

async function connectGoogle(kind, senders) {
  const request = ++googleRequest;
  googleStatus = "googleLoading";
  renderGoogle();
  try {
    const result = await (kind === "classroom" ? loadClassroom() : loadTeacherMail(senders));
    if (request !== googleRequest) return;
    if (kind === "classroom") {
      remoteTasks = result;
      state.classroomTasks = result;
      saveState();
    } else remoteMail = result;
    googleStatus = kind === "classroom" ? "googleReady" : "gmailReady";
  } catch (error) {
    if (request !== googleRequest) return;
    if (kind === "gmail") remoteMail = null;
    googleStatus = error.message === "denied" ? "googleDenied" : "googleFailed";
  }
  render();
}

for (const select of [$("#language"), $("#account-language")]) {
  select.addEventListener("change", () => {
    chooseLanguage(select.value);
    if (connections.open) showConnections(connectionView);
  });
}

function updateNavigation() {
  const active = location.hash || "#start";
  document.querySelectorAll(".site-nav a").forEach((link) => {
    if (link.hash === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

document.querySelectorAll("[data-add]").forEach((button) => button.addEventListener("click", () => editTask()));
document.querySelectorAll("[data-filter], [data-view]").forEach((button) => button.addEventListener("click", () => {
  filter = button.dataset.filter ?? button.dataset.view;
  render();
  if (button.dataset.view) $("#tasks").scrollIntoView();
}));
document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
document.querySelectorAll("[data-school]").forEach((button) => button.addEventListener("click", () => showConnections(button.dataset.school)));
$("#show-connections").addEventListener("click", () => showConnections("all"));
$("#open-grades").addEventListener("click", () => grades.showModal());
$("#grades-from-connections").addEventListener("click", () => {
  connections.close();
  grades.showModal();
});
$("#grade-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const subject = $("#grade-subject");
  const input = $("#grade-value");
  const value = Number(input.value.replace(",", "."));
  if (!subject.value.trim()) {
    subject.setCustomValidity(t("subject"));
    subject.reportValidity();
    return;
  }
  if (!Number.isFinite(value) || value < 0 || value > 10) {
    input.setCustomValidity(t("gradeRange"));
    input.reportValidity();
    return;
  }
  state.grades.push({ subject: subject.value.trim(), value, id: createId() });
  event.target.reset();
  saveState("stored");
  renderGrades();
  subject.focus();
});
for (const input of [$("#grade-subject"), $("#grade-value"), $("#task-title"), $("#teacher-senders")]) {
  input.addEventListener("input", () => input.setCustomValidity(""));
}
$("#connect-classroom").addEventListener("click", () => connectGoogle("classroom"));
$("#teacher-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#teacher-senders");
  const senders = [...new Set(input.value.trim().toLowerCase().split(/\s*\n\s*/).filter(Boolean))];
  if (!senders.length || senders.length > 10 || senders.some((address) => !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(address))) {
    input.setCustomValidity(t("teacherInvalid"));
    input.reportValidity();
    return;
  }
  connectGoogle("gmail", senders);
});
$("#disconnect-google").addEventListener("click", () => {
  googleRequest++;
  forgetGoogleTokens();
  remoteTasks = [];
  delete state.classroomTasks;
  remoteMail = null;
  googleStatus = "";
  $("#teacher-form").reset();
  saveState();
  render();
});
taskForm.addEventListener("submit", saveTask);
$("#speak-today").addEventListener("click", readToday);
$("#show-reminder-help").addEventListener("click", () => openReminder());
$("#export-calendar").addEventListener("click", exportCalendar);
$("#copy-prompt").addEventListener("click", async () => {
  const prompt = $("#reminder-prompt");
  try {
    await navigator.clipboard.writeText(prompt.value);
    notify("clipboardCopied");
  } catch {
    prompt.focus();
    prompt.select();
    notify("clipboardReady");
  }
});
$("#opening-reminder").addEventListener("change", (event) => {
  state.opening = event.target.checked;
  dismissedDate = "";
  saveState();
  renderCheckIn();
});
$("#dismiss-opening").addEventListener("click", () => {
  dismissedDate = dateKey();
  renderCheckIn();
});
document.addEventListener("click", (event) => {
  if (openedMenu && !openedMenu.panel.contains(event.target) && !openedMenu.trigger.contains(event.target)) closeTaskMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && openedMenu) closeTaskMenu(true);
});
window.addEventListener("hashchange", updateNavigation);
window.addEventListener("storage", (event) => {
  // Lingua cambiata in Villa Studio (che la salva già nell'account) o in un'altra scheda.
  if (event.key === languageKey && Object.hasOwn(languages, event.newValue ?? "") && event.newValue !== state.language) {
    state.language = event.newValue;
    if (activeAccount) activeAccount.language = event.newValue;
    translate();
  }
  if (stateKey && event.key === stateKey) {
    state = readState();
    if (activeAccount?.language) state.language = activeAccount.language;
    remoteTasks = Array.isArray(state.classroomTasks) ? state.classroomTasks : [];
    translate();
  }
});
function updateTime() {
  if (renderedToday !== dateKey()) render();
  else renderCheckIn();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  updateTime();
  pullState(); // aggiornamenti fatti da un altro dispositivo
});
setInterval(updateTime, 15000);
attachPlatformTools();
attachVilla();
attachSchoolImport();
translate();
updateNavigation();
attachUsers();
attachAccounts();
