"use strict";

// Finestra «Utenti»: visibile solo all'amministratore, che crea e modifica gli account (api/users.php).
const languageNames = { it: "Italiano", de: "Deutsch", en: "English" };

function attachUsers() {
  const dialog = $("#users-dialog");
  const form = $("#users-form");
  const nameInput = $("#user-name");
  const username = $("#user-username");
  const pin = $("#user-pin");
  const language = $("#user-language");
  const active = $("#user-active");
  const status = $("#users-status");
  let users = [];
  let editing = null;

  async function request(data) {
    let response;
    let result = {};
    try {
      response = await fetch("api/users.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify(data),
      });
      result = await response.json();
    } catch { /* rete assente o risposta non JSON */ }
    if (response?.ok) return result;
    const key = `usersError_${result.error}`;
    throw new Error(Object.hasOwn(words, key) ? key : "accountUnavailable");
  }

  function edit(user) {
    editing = user;
    form.reset();
    nameInput.value = user?.name ?? "";
    username.value = user?.username ?? "";
    username.disabled = Boolean(user);
    pin.required = !user;
    language.value = user ? user.language ?? "it" : state.language;
    active.checked = user?.active ?? true;
    active.disabled = user?.id === activeAccount?.id;
    $("#user-active-row").hidden = !user;
    $("#user-cancel").hidden = !user;
    $("#users-form-title").textContent = user ? t("usersEdit", { name: user.name }) : t("usersAdd");
    $("#user-pin-label").textContent = t(user ? "usersPinNew" : "usersPin");
    $("#user-save").textContent = t(user ? "usersSave" : "usersAdd");
    status.textContent = "";
  }

  function render() {
    $("#users-list").replaceChildren(...users.map((user) => {
      const row = node("li", user.active ? "user-row" : "user-row is-inactive");
      const text = node("div");
      const details = [user.username, languageNames[user.language] ?? "–"];
      if (user.admin) details.push(t("usersAdmin"));
      if (!user.active) details.push(t("usersInactive"));
      text.append(node("strong", "", user.name), node("small", "muted", details.join(" · ")));
      const button = node("button", "icon-button");
      button.type = "button";
      button.setAttribute("aria-label", t("usersEdit", { name: user.name }));
      button.append(icon("edit"));
      button.addEventListener("click", () => { edit(user); nameInput.focus(); });
      row.append(text, button);
      return row;
    }));
  }

  async function load() {
    users = (await request({ action: "list" })).items;
    render();
  }

  $("#open-users").addEventListener("click", async () => {
    $("#account-dialog").close();
    users = [];
    render();
    edit(null);
    dialog.showModal();
    try { await load(); } catch (error) { status.textContent = t(error.message); }
  });
  $("#user-cancel").addEventListener("click", () => edit(null));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const save = $("#user-save");
    const user = editing;
    const data = { name: nameInput.value.trim(), pin: pin.value, language: language.value };
    save.disabled = true;
    status.textContent = t("accountWorking");
    try {
      await request(user
        ? { action: "update", id: user.id, active: active.checked, ...data }
        : { action: "create", username: username.value.trim().toLowerCase(), ...data });
      if (user && user.id === activeAccount?.id) {
        activeAccount.name = data.name;
        state.name = data.name;
        chooseLanguage(data.language);
      }
      edit(null);
      status.textContent = t("usersSaved", { name: data.name });
      await load();
    } catch (error) {
      status.textContent = t(error.message);
    } finally {
      save.disabled = false;
    }
  });
}
