"use strict";

// Accesso unico (nome utente + PIN) condiviso con Villa Studio: sessione PHP in api/auth.php.
// Gli account li crea il genitore (users.js): qui c'è solo l'accesso, nessuna registrazione.
const accountEndpoint = "api/auth.php";
const accountUpdatesKey = "villaclass:account-updated";
let activeAccount = null;

async function requestAccount(data) {
  const response = await fetch(accountEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify(data),
  });
  let result = {};
  try { result = await response.json(); } catch { /* risposta non JSON */ }
  if (!response.ok) {
    const code = response.status === 401 ? "accountWrong" : response.status === 429 ? "accountRate"
      : response.status === 400 ? "accountInvalid" : "accountUnavailable";
    throw new Error(code);
  }
  return result.account ?? null;
}

function attachAccounts() {
  const dialog = $("#account-dialog");
  const form = $("#account-form");
  const nameInput = $("#account-name");
  const pin = $("#account-pin");
  const submit = $("#account-submit");
  const signOut = $("#account-sign-out");
  const status = $("#account-status");
  const closeButton = dialog.querySelector("[data-close]");
  let busy = false;
  let revision = 0;
  let pickedLanguage = ""; // scelta nella finestra di accesso: vale più della lingua predefinita

  function setMode() {
    const signedIn = Boolean(activeAccount);
    form.hidden = signedIn;
    signOut.hidden = !signedIn;
    $("#open-users").hidden = !activeAccount?.admin;
    closeButton.hidden = !signedIn;
    $("#account-heading").textContent = t(signedIn ? "accountTitle" : "accountLogin");
    $("#account-summary").hidden = !signedIn;
    $("#account-summary").textContent = activeAccount ? t("accountSignedIn", { name: activeAccount.name }) : "";
    submit.textContent = t("accountLogin");
    pin.value = "";
  }

  function showError(error) {
    const known = ["accountInvalid", "accountWrong", "accountRate", "accountUnavailable"];
    status.textContent = t(known.includes(error.message) ? error.message : "accountUnavailable");
  }

  function setBusy(value) {
    busy = value;
    for (const control of [nameInput, pin, submit, signOut, closeButton]) control.disabled = value;
  }

  async function updateAccount(account) {
    if (activeAccount?.id === account?.id) {
      if (!account) openAccount();
      else activeAccount = account; // nome, lingua o ruolo possono essere cambiati
      return;
    }
    activeAccount = account;
    await switchAccountState(account);
    if (account && dialog.open && !busy) dialog.close();
    if (!account) openAccount();
  }

  async function restore() {
    const version = ++revision;
    try {
      const account = await requestAccount({ action: "me" });
      if (version === revision) await updateAccount(account);
    } catch {
      if (version === revision && !activeAccount) {
        openAccount();
        status.textContent = t("accountUnavailable");
      }
    }
  }

  function broadcast() {
    try {
      localStorage.setItem(accountUpdatesKey, String(Date.now()));
    } catch {
      // Storage disattivato: la sessione funziona comunque in questa scheda.
    }
  }

  function openAccount() {
    status.textContent = "";
    if (!activeAccount) nameInput.value = "";
    setMode();
    if (!dialog.open) dialog.showModal();
  }

  $("#account-language").addEventListener("change", (event) => {
    pickedLanguage = event.target.value;
    $("#account-heading").textContent = t("accountLogin");
  });
  $("#open-villa-account").addEventListener("click", openAccount);
  dialog.addEventListener("close", () => {
    pin.value = "";
    if (!activeAccount) setTimeout(openAccount); // senza accesso l'agenda resta chiusa
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy || !activeAccount) event.preventDefault();
  });

  async function submitAccount(data) {
    if (busy) return;
    const version = ++revision;
    setBusy(true);
    status.textContent = t("accountWorking");
    try {
      const account = await requestAccount(data);
      if (version !== revision) return;
      setBusy(false);
      status.textContent = "";
      await updateAccount(account);
      if (activeAccount && pickedLanguage && pickedLanguage !== activeAccount.language) chooseLanguage(pickedLanguage);
      pickedLanguage = "";
      broadcast();
      if (account && dialog.open) dialog.close();
    } catch (error) {
      pin.value = "";
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitAccount({ action: "login", username: nameInput.value.trim().toLowerCase(), pin: pin.value });
  });
  signOut.addEventListener("click", () => submitAccount({ action: "logout" }));
  window.addEventListener("villa:session-lost", () => { if (!busy) restore(); });
  window.addEventListener("storage", (event) => {
    if (event.key === accountUpdatesKey && !busy) restore();
  });
  return restore();
}
