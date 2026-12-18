"use strict";

function saveFile(filename, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function copyField(field) {
  try {
    await navigator.clipboard.writeText(field.value);
    notify("clipboardCopied");
  } catch {
    field.focus();
    field.select();
    notify("clipboardReady");
  }
}

function attachPlatformTools() {
  const alarmDialog = $("#alarm-dialog");
  const alarmForm = $("#alarm-form");
  const alarmDate = $("#alarm-date");
  const alarmTime = $("#alarm-time");
  const alarmDevice = $("#alarm-device");
  const alarmRepeat = $("#alarm-repeat");
  const alarmResult = $("#alarm-result");
  const alarmCommand = $("#alarm-command");

  $("#open-alarm").addEventListener("click", () => {
    alarmDate.min = dateKey();
    if (!alarmDate.value || alarmDate.value < alarmDate.min) alarmDate.value = dateKey(daysAhead(1));
    alarmDialog.showModal();
  });
  alarmForm.addEventListener("input", () => {
    alarmTime.setCustomValidity("");
    alarmResult.hidden = true;
  });

  function firstAlarm() {
    const day = new Date(`${alarmDate.value}T${alarmTime.value}`);
    if (alarmRepeat.value === "weekdays") {
      while ([0, 6].includes(day.getDay())) day.setDate(day.getDate() + 1);
    }
    return day;
  }

  alarmForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const first = firstAlarm();
    if (Number.isNaN(first.valueOf()) || first <= new Date()) {
      alarmTime.setCustomValidity(t("alarmPast"));
      alarmTime.reportValidity();
      return;
    }
    const repeat = alarmRepeat.value === "weekdays" ? "alarmOnWeekdays" : alarmRepeat.value === "daily" ? "alarmEveryDay" : "alarmAtDay";
    alarmCommand.value = t("alarmPrompt", {
      time: alarmTime.value,
      repeat: t(repeat, { day: dateLabel(first, { dateStyle: "long" }) }),
    });
    $("#alarm-instructions").textContent = t(alarmDevice.value === "ios" ? "alarmIos" : "alarmAndroid");
    alarmResult.hidden = false;
  });
  $("#alarm-copy").addEventListener("click", () => copyField(alarmCommand));
  $("#alarm-export").addEventListener("click", () => {
    const first = firstAlarm();
    const start = `${dateKey(first).replaceAll("-", "")}T${alarmTime.value.replace(":", "")}00`;
    const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
    const rule = { weekdays: "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", daily: "RRULE:FREQ=DAILY" }[alarmRepeat.value];
    const title = calendarEscape(t("alarmTitle"));
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VillaClass//Alarm//IT", "BEGIN:VEVENT",
      `UID:${createId()}@villaclass.local`, `DTSTAMP:${stamp}`, `DTSTART:${start}`,
      "DURATION:PT5M", `SUMMARY:${title}`, ...(rule ? [rule] : []),
      "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", `DESCRIPTION:${title}`, "END:VALARM",
      "END:VEVENT", "END:VCALENDAR", "",
    ];
    saveFile("villaclass-alarm.ics", "text/calendar;charset=utf-8", lines.map(foldCalendarLine).join("\r\n"));
  });
}
