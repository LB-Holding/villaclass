"use strict";

const classroomCourseworkScope = "https://www.googleapis.com/auth/classroom.coursework.me.readonly";
const classroomSubmissionsScope = "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly";
const classroomScopes = [
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  classroomCourseworkScope,
];
const gmailScope = "https://www.googleapis.com/auth/gmail.readonly";
let googleLibrary;
const googleTokens = new Set();

function loadGoogleLibrary() {
  if (!googleLibrary) {
    googleLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.onload = () => resolve(window.google.accounts.oauth2);
      script.onerror = () => {
        script.remove();
        googleLibrary = undefined;
        reject(new Error("provider"));
      };
      document.head.append(script);
    });
  }
  return googleLibrary;
}

async function googleToken(scopes) {
  const identity = await loadGoogleLibrary();
  return new Promise((resolve, reject) => {
    const client = identity.initTokenClient({
      client_id: schoolConfig.googleClientId,
      scope: scopes.join(" "),
      include_granted_scopes: false,
      callback(response) {
        if (response.error || !response.access_token || !scopes.every((scope) =>
          identity.hasGrantedAllScopes(response, scope) ||
          (scope === classroomCourseworkScope && identity.hasGrantedAllScopes(response, classroomSubmissionsScope))
        )) {
          reject(new Error("denied"));
          return;
        }
        googleTokens.add(response.access_token);
        resolve(response.access_token);
      },
      error_callback: () => reject(new Error("denied")),
    });
    client.requestAccessToken({ prompt: "select_account" });
  });
}

function forgetGoogleTokens() {
  // Clear this tab's session. Account-level revocation is available in Google Account.
  googleTokens.clear();
}

async function schoolRead(url, token) {
  if (!googleTokens.has(token)) throw new Error("expired");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "denied" : "provider");
  return response.json();
}

async function classroomPages(path, list, token, params) {
  const address = new URL(`https://classroom.googleapis.com/v1/${path}`);
  for (const [key, value] of Object.entries(params)) address.searchParams.set(key, value);
  let pageToken;
  const items = [];
  do {
    if (pageToken) address.searchParams.set("pageToken", pageToken);
    const page = await schoolRead(address, token);
    items.push(...(page[list] ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items;
}

function safeClassroomLink(value) {
  try {
    const url = new URL(value);
    return url.origin === "https://classroom.google.com" ? url.href : "";
  } catch {
    return "";
  }
}

function courseworkDate(work) {
  if (!work.dueDate) return "";
  const { year, month, day } = work.dueDate;
  if (!work.dueTime) return [year, month, day].map((part, index) => String(part).padStart(index ? 2 : 4, "0")).join("-");
  const { hours = 0, minutes = 0, seconds = 0 } = work.dueTime;
  return dateKey(new Date(Date.UTC(year, month - 1, day, hours, minutes, seconds)));
}

async function loadClassroom() {
  const token = await googleToken(classroomScopes);
  try {
    const courses = await classroomPages("courses", "courses", token, { studentId: "me", courseStates: "ACTIVE" });
    const tasks = [];
    // Process a bounded number of courses concurrently to avoid quota bursts.
    for (let start = 0; start < courses.length; start += 4) {
      const batch = await Promise.all(courses.slice(start, start + 4).map(async (course) => {
        const path = `courses/${encodeURIComponent(course.id)}/courseWork`;
        const [works, submissions] = await Promise.all([
          classroomPages(path, "courseWork", token, { courseWorkStates: "PUBLISHED" }),
          classroomPages(`${path}/-/studentSubmissions`, "studentSubmissions", token, { userId: "me" }),
        ]);
        const completed = new Set(submissions.filter((entry) => ["TURNED_IN", "RETURNED"].includes(entry.state)).map((entry) => entry.courseWorkId));
        return works.map((work) => ({
          id: `classroom:${course.id}:${work.id}`,
          title: work.title,
          subject: course.name,
          source: "classroom",
          date: courseworkDate(work),
          done: completed.has(work.id),
          url: safeClassroomLink(work.alternateLink),
          remote: true,
        }));
      }));
      tasks.push(...batch.flat());
    }
    return tasks;
  } finally {
    googleTokens.delete(token);
  }
}

async function loadTeacherMail(senders) {
  const token = await googleToken([gmailScope]);
  try {
    const address = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
    address.searchParams.set("q", `newer_than:30d {${senders.map((sender) => `from:${sender}`).join(" ")}}`);
    address.searchParams.set("maxResults", "20");
    const page = await schoolRead(address, token);
    const mails = await Promise.all((page.messages ?? []).map(async (message) => {
      const metadata = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(message.id)}`);
      metadata.searchParams.set("format", "metadata");
      for (const name of ["Subject", "From"]) metadata.searchParams.append("metadataHeaders", name);
      metadata.searchParams.set("fields", "internalDate,payload(headers)");
      const mail = await schoolRead(metadata, token);
      const header = (name) => mail.payload?.headers?.find((item) => item.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      const from = header("From");
      const sender = (from.match(/<([^<>]+)>\s*$/)?.[1] ?? from).trim().toLowerCase();
      return senders.includes(sender) ? { from, title: header("Subject"), date: Number(mail.internalDate) } : null;
    }));
    return mails.filter(Boolean);
  } finally {
    googleTokens.delete(token);
  }
}
