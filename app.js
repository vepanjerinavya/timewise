const USERS_KEY = "timewise_users_v2";
const SESSION_KEY = "timewise_session_v2";
const THEME_KEY = "timewise_theme_v2";

let currentUser = null;
let authMode = "signin";
let pomoTimer = null;
let pomoSeconds = 25 * 60;
let pomoMode = "focus";
let pomoDurationMin = 25;
let lastFiredMinute = "";

function defaultSettings(name = "User") {
  return {
    appTitle: "TimeWise",
    appSubtitle: "Offline Personal Time & Study Manager",
    logoText: "TW",
    displayName: name,
    accent: "sky",
    attendanceTarget: 75,
    soundEnabled: true
  };
}

function defaultData(name = "User") {
  const today = new Date().toISOString().slice(0, 10);
  return {
    streak: 1,
    lastActive: today,
    settings: defaultSettings(name),
    schedule: [],
    goals: [],
    deadlines: [],
    attendance: [],
    notes: [],
    exams: [],
    reminders: [],
    focusSessions: 0,
    weeklyFocus: { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 }
  };
}

function demoData() {
  const d = new Date();
  const addDays = (n) => {
    const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10);
  };
  return {
    streak: 5,
    lastActive: d.toISOString().slice(0, 10),
    settings: defaultSettings("Hithendra (Demo)"),
    schedule: [
      { id: 1, start: "06:30", end: "08:00", title: "Python & DSA Practice", tag: "Study" },
      { id: 2, start: "09:30", end: "12:30", title: "Core Classes / Work Block", tag: "Work" },
      { id: 3, start: "18:00", end: "19:00", title: "Revision & Notes", tag: "Revision" }
    ],
    goals: [
      { id: 1, text: "Complete 2 coding problems", priority: "High", done: true },
      { id: 2, text: "Revise SQL joins", priority: "Medium", done: false },
      { id: 3, text: "Read 20 pages", priority: "Low", done: false }
    ],
    deadlines: [
      { id: 1, title: "Mini Project Report", subject: "CSE", date: addDays(3), done: false },
      { id: 2, title: "Aptitude Mock Test", subject: "Placement", date: addDays(6), done: false }
    ],
    attendance: [
      { id: 1, subject: "Data Structures", present: 18, total: 20 },
      { id: 2, subject: "Operating Systems", present: 14, total: 18 },
      { id: 3, subject: "Computer Networks", present: 11, total: 16 }
    ],
    notes: [
      { id: 1, title: "SQL Joins Summary", subject: "DBMS", body: "INNER JOIN = matching rows\nLEFT JOIN = all left + matched right" },
      { id: 2, title: "Time Complexity", subject: "DSA", body: "Binary Search: O(log n)\nMerge Sort: O(n log n)" }
    ],
    exams: [
      { id: 1, name: "Semester End Exams", date: addDays(21) },
      { id: 2, name: "Coding Assessment", date: addDays(9) }
    ],
    reminders: [
      { id: 1, title: "Drink water & stretch", time: "11:00", active: true }
    ],
    focusSessions: 2,
    weeklyFocus: { Mon: 50, Tue: 75, Wed: 40, Thu: 90, Fri: 60, Sat: 50, Sun: 25 }
  };
}

function playChime() {
  const data = getData();
  if (data.settings && data.settings.soundEnabled === false) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.62);
  } catch (e) {}
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 3200);
}

function getUsers() { return JSON.parse(localStorage.getItem(USERS_KEY) || "{}"); }
function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
function userDataKey(email) { return "timewise_data_v2_" + email.toLowerCase(); }

function getData() {
  if (!currentUser) return defaultData("User");
  const raw = JSON.parse(localStorage.getItem(userDataKey(currentUser.email)) || "null");
  const base = defaultData(currentUser.name);
  return {
    ...base,
    ...(raw || {}),
    settings: { ...defaultSettings(currentUser.name), ...((raw && raw.settings) || {}) },
    weeklyFocus: { ...base.weeklyFocus, ...((raw && raw.weeklyFocus) || {}) }
  };
}
function saveData(data) {
  if (!currentUser) return;
  localStorage.setItem(userDataKey(currentUser.email), JSON.stringify(data));
}

function applyBranding() {
  const data = getData();
  const s = data.settings;
  document.title = `${s.appTitle} — Personal Time & Study Manager`;
  document.getElementById("sidebarTitle").textContent = s.appTitle;
  document.getElementById("authAppTitle").textContent = s.appTitle;
  document.getElementById("authAppSubtitle").textContent = s.appSubtitle;
  const logo = (s.logoText || "TW").toUpperCase();
  document.getElementById("sidebarLogo").textContent = logo;
  document.querySelectorAll(".auth-brand .brand-logo").forEach(el => el.textContent = logo);

  document.body.classList.remove("accent-emerald", "accent-violet", "accent-amber");
  if (s.accent && s.accent !== "sky") document.body.classList.add("accent-" + s.accent);

  const displayName = s.displayName || currentUser.name;
  document.getElementById("userNameDisplay").textContent = displayName;
  document.getElementById("userAvatar").textContent = (displayName[0] || "U").toUpperCase();
  document.getElementById("kpiAttendanceHint").textContent = `Target: ${s.attendanceTarget || 75}% minimum`;

  // Populate settings inputs
  document.getElementById("setAppTitle").value = s.appTitle;
  document.getElementById("setAppSubtitle").value = s.appSubtitle;
  document.getElementById("setLogoText").value = logo;
  document.getElementById("setUserName").value = displayName;
  document.getElementById("setAccentColor").value = s.accent || "sky";
  document.getElementById("setAttendanceTarget").value = s.attendanceTarget || 75;
  document.getElementById("setSoundEnabled").checked = s.soundEnabled !== false;
}

// AUTH UI
const tabSignIn = document.getElementById("tabSignIn");
const tabSignUp = document.getElementById("tabSignUp");
const nameGroup = document.getElementById("nameGroup");
const roleGroup = document.getElementById("roleGroup");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authError = document.getElementById("authError");

tabSignIn.addEventListener("click", () => {
  authMode = "signin";
  tabSignIn.classList.add("active"); tabSignUp.classList.remove("active");
  nameGroup.classList.add("hidden"); roleGroup.classList.add("hidden");
  authSubmitBtn.textContent = "Sign In to TimeWise"; authError.textContent = "";
});
tabSignUp.addEventListener("click", () => {
  authMode = "signup";
  tabSignUp.classList.add("active"); tabSignIn.classList.remove("active");
  nameGroup.classList.remove("hidden"); roleGroup.classList.remove("hidden");
  authSubmitBtn.textContent = "Create Account"; authError.textContent = "";
});

document.getElementById("authForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("authEmail").value.trim().toLowerCase();
  const password = document.getElementById("authPassword").value;
  const users = getUsers();
  authError.textContent = "";

  if (authMode === "signup") {
    const name = document.getElementById("authName").value.trim() || "User";
    const role = document.getElementById("authRole").value;
    if (users[email]) { authError.textContent = "Account already exists. Please sign in."; return; }
    users[email] = { name, email, password, role };
    saveUsers(users);
    localStorage.setItem(userDataKey(email), JSON.stringify(defaultData(name)));
    loginUser(users[email]);
    showToast("Account created! Welcome.");
  } else {
    const user = users[email];
    if (!user || user.password !== password) { authError.textContent = "Invalid email or password."; return; }
    loginUser(user);
    showToast("Welcome back, " + user.name + "!");
  }
});

document.getElementById("demoLoginBtn").addEventListener("click", () => {
  const users = getUsers();
  const demo = { name: "Hithendra (Demo)", email: "demo@timewise.local", password: "demo", role: "Student" };
  users[demo.email] = demo;
  saveUsers(users);
  if (!localStorage.getItem(userDataKey(demo.email))) {
    localStorage.setItem(userDataKey(demo.email), JSON.stringify(demoData()));
  }
  loginUser(demo);
  showToast("Demo account loaded!");
});

function loginUser(user) {
  currentUser = user;
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  document.getElementById("authView").classList.add("hidden");
  document.getElementById("appView").classList.remove("hidden");
  document.getElementById("userEmailDisplay").textContent = user.email;
  document.getElementById("sidebarRole").textContent = user.role || "Student";
  document.getElementById("todayDate").textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });
  applyBranding();
  renderAll();
}

document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
  document.getElementById("appView").classList.add("hidden");
  document.getElementById("authView").classList.remove("hidden");
});

// THEME
const themeToggle = document.getElementById("themeToggle");
function applyTheme(t) {
  if (t === "light") { document.body.classList.add("light"); themeToggle.textContent = "Dark Mode"; }
  else { document.body.classList.remove("light"); themeToggle.textContent = "Light Mode"; }
}
applyTheme(localStorage.getItem(THEME_KEY) || "dark");
themeToggle.addEventListener("click", () => {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
  renderCharts();
});

// NAV
const titles = {
  dashboard: "Dashboard", schedule: "Study & Work Schedule", pomodoro: "Pomodoro Timer",
  goals: "Daily Goals", deadlines: "Assignment Deadlines", attendance: "Attendance Tracker",
  notes: "Quick Study Notes", exams: "Exam Countdown", analytics: "Progress Charts",
  reminders: "Automatic Reminders", settings: "Settings"
};
function switchSection(id) {
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.section === id));
  document.querySelectorAll(".section").forEach(s => s.classList.toggle("active", s.id === "section-" + id));
  document.getElementById("pageTitle").textContent = titles[id] || "TimeWise";
  if (id === "analytics") renderCharts();
}
document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => switchSection(btn.dataset.section)));

// EXPORT / IMPORT / RESET
function exportBackup() {
  const blob = new Blob([JSON.stringify(getData(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "timewise-backup.json";
  a.click();
  showToast("Backup exported as JSON!");
}
document.getElementById("exportBtn").addEventListener("click", exportBackup);
document.getElementById("exportSettingsBtn").addEventListener("click", exportBackup);

document.getElementById("importFileInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      saveData(parsed);
      applyBranding();
      renderAll();
      showToast("Backup restored!");
    } catch { showToast("Invalid JSON file."); }
  };
  reader.readAsText(file);
});

document.getElementById("resetDemoBtn").addEventListener("click", () => {
  saveData(demoData());
  applyBranding();
  renderAll();
  showToast("Sample data loaded!");
});

document.getElementById("wipeDataBtn").addEventListener("click", () => {
  if (!confirm("Wipe all data for this account?")) return;
  saveData(defaultData(currentUser.name));
  applyBranding();
  renderAll();
  showToast("Account data wiped.");
});

// SETTINGS SAVE
document.getElementById("settingsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.settings = {
    appTitle: document.getElementById("setAppTitle").value.trim() || "TimeWise",
    appSubtitle: document.getElementById("setAppSubtitle").value.trim() || "Offline Time Manager",
    logoText: (document.getElementById("setLogoText").value.trim() || "TW").toUpperCase(),
    displayName: document.getElementById("setUserName").value.trim() || currentUser.name,
    accent: document.getElementById("setAccentColor").value,
    attendanceTarget: Math.max(50, Math.min(100, Number(document.getElementById("setAttendanceTarget").value) || 75)),
    soundEnabled: document.getElementById("setSoundEnabled").checked
  };
  saveData(data);
  applyBranding();
  renderAll();
  showToast("Settings saved!");
});

// SCHEDULE
document.getElementById("scheduleForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.schedule.push({
    id: Date.now(), start: document.getElementById("schedTime").value,
    end: document.getElementById("schedEnd").value,
    title: document.getElementById("schedTitle").value.trim(), tag: document.getElementById("schedTag").value
  });
  data.schedule.sort((a, b) => a.start.localeCompare(b.start));
  saveData(data); e.target.reset(); renderAll();
});
window.delSchedule = (id) => { const d = getData(); d.schedule = d.schedule.filter(x => x.id !== id); saveData(d); renderAll(); };

// GOALS
document.getElementById("goalForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.goals.push({ id: Date.now(), text: document.getElementById("goalInput").value.trim(), priority: document.getElementById("goalPriority").value, done: false });
  saveData(data); e.target.reset(); renderAll();
});
document.getElementById("clearDoneGoalsBtn").addEventListener("click", () => {
  const data = getData();
  data.goals = data.goals.filter(g => !g.done);
  saveData(data); renderAll(); showToast("Cleared completed goals.");
});
window.toggleGoal = (id) => { const d = getData(); const g = d.goals.find(x => x.id === id); if (g) g.done = !g.done; saveData(d); renderAll(); };
window.delGoal = (id) => { const d = getData(); d.goals = d.goals.filter(x => x.id !== id); saveData(d); renderAll(); };

// DEADLINES
document.getElementById("deadlineForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.deadlines.push({ id: Date.now(), title: document.getElementById("deadTitle").value.trim(), subject: document.getElementById("deadSubject").value.trim(), date: document.getElementById("deadDate").value, done: false });
  data.deadlines.sort((a, b) => a.date.localeCompare(b.date));
  saveData(data); e.target.reset(); renderAll();
});
window.toggleDeadline = (id) => { const d = getData(); const x = d.deadlines.find(item => item.id === id); if (x) x.done = !x.done; saveData(d); renderAll(); };
window.delDeadline = (id) => { const d = getData(); d.deadlines = d.deadlines.filter(x => x.id !== id); saveData(d); renderAll(); };

// ATTENDANCE
document.getElementById("attendanceForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.attendance.push({ id: Date.now(), subject: document.getElementById("attSubject").value.trim(), present: 0, total: 0 });
  saveData(data); e.target.reset(); renderAll();
});
window.markAtt = (id, isPresent) => { const d = getData(); const s = d.attendance.find(x => x.id === id); if (s) { s.total += 1; if (isPresent) s.present += 1; } saveData(d); renderAll(); };
window.delAtt = (id) => { const d = getData(); d.attendance = d.attendance.filter(x => x.id !== id); saveData(d); renderAll(); };

// NOTES
document.getElementById("noteForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.notes.unshift({
    id: Date.now(),
    title: document.getElementById("noteTitle").value.trim(),
    subject: document.getElementById("noteSubject").value.trim() || "General",
    body: document.getElementById("noteBody").value.trim()
  });
  saveData(data); e.target.reset(); renderAll(); showToast("Note saved!");
});
document.getElementById("noteSearch").addEventListener("input", renderAll);
window.delNote = (id) => { const d = getData(); d.notes = d.notes.filter(x => x.id !== id); saveData(d); renderAll(); };

// EXAMS
document.getElementById("examForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.exams.push({ id: Date.now(), name: document.getElementById("examName").value.trim(), date: document.getElementById("examDate").value });
  data.exams.sort((a, b) => a.date.localeCompare(b.date));
  saveData(data); e.target.reset(); renderAll();
});
window.delExam = (id) => { const d = getData(); d.exams = d.exams.filter(x => x.id !== id); saveData(d); renderAll(); };

// REMINDERS
document.getElementById("reminderForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const data = getData();
  data.reminders.push({ id: Date.now(), title: document.getElementById("remTitle").value.trim(), time: document.getElementById("remTime").value, active: true });
  saveData(data); e.target.reset(); renderAll(); showToast("Reminder saved!");
});
window.delRem = (id) => { const d = getData(); d.reminders = d.reminders.filter(x => x.id !== id); saveData(d); renderAll(); };
document.getElementById("testSoundBtn").addEventListener("click", () => { playChime(); showToast("Alert sound tested!"); });

setInterval(() => {
  if (!currentUser) return;
  const hhmm = new Date().toTimeString().slice(0, 5);
  if (hhmm === lastFiredMinute) return;
  const due = getData().reminders.filter(r => r.active && r.time === hhmm);
  if (due.length) { lastFiredMinute = hhmm; playChime(); due.forEach(r => showToast("Reminder: " + r.title)); }
}, 15000);

// POMODORO
function updatePomoDisplay() {
  const m = String(Math.floor(pomoSeconds / 60)).padStart(2, "0");
  const s = String(pomoSeconds % 60).padStart(2, "0");
  document.getElementById("pomoDisplay").textContent = `${m}:${s}`;
}
document.querySelectorAll(".pomo-mode-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    clearInterval(pomoTimer); pomoTimer = null;
    pomoMode = btn.dataset.mode; pomoDurationMin = Number(btn.dataset.min); pomoSeconds = pomoDurationMin * 60;
    document.querySelectorAll(".pomo-mode-btn").forEach(b => b.className = b === btn ? "btn btn-sm btn-primary pomo-mode-btn" : "btn btn-sm btn-ghost pomo-mode-btn");
    document.getElementById("pomoLabel").textContent = pomoMode === "focus" ? "Focus Session — Stay Consistent" : "Break Time — Relax Your Eyes";
    updatePomoDisplay();
  });
});
document.getElementById("pomoApplyCustom").addEventListener("click", () => {
  clearInterval(pomoTimer); pomoTimer = null;
  const v = Math.max(1, Math.min(120, Number(document.getElementById("pomoCustomMin").value) || 25));
  pomoMode = "focus"; pomoDurationMin = v; pomoSeconds = v * 60; updatePomoDisplay();
});
document.getElementById("pomoStartBtn").addEventListener("click", () => {
  if (pomoTimer) return;
  pomoTimer = setInterval(() => {
    if (pomoSeconds > 0) { pomoSeconds -= 1; updatePomoDisplay(); }
    else {
      clearInterval(pomoTimer); pomoTimer = null; playChime();
      if (pomoMode === "focus") {
        const d = getData(); d.focusSessions += 1;
        const dayKey = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()];
        d.weeklyFocus[dayKey] = (d.weeklyFocus[dayKey] || 0) + pomoDurationMin;
        saveData(d); renderAll(); showToast("Focus session complete!");
      } else { showToast("Break finished!"); }
    }
  }, 1000);
});
document.getElementById("pomoPauseBtn").addEventListener("click", () => { clearInterval(pomoTimer); pomoTimer = null; });
document.getElementById("pomoResetBtn").addEventListener("click", () => { clearInterval(pomoTimer); pomoTimer = null; pomoSeconds = pomoDurationMin * 60; updatePomoDisplay(); });

function daysLeft(dateStr) {
  const today = new Date().setHours(0,0,0,0);
  const target = new Date(dateStr + "T00:00:00").getTime();
  return Math.round((target - today) / 86400000);
}

function renderAll() {
  const data = getData();
  const targetAtt = data.settings.attendanceTarget || 75;
  document.getElementById("streakBadge").textContent = `Streak: ${data.streak || 1} days`;

  const doneGoals = data.goals.filter(g => g.done).length;
  const totalGoals = data.goals.length;
  const gPct = totalGoals ? Math.round((doneGoals / totalGoals) * 100) : 0;
  document.getElementById("kpiGoals").textContent = `${doneGoals} / ${totalGoals}`;
  document.getElementById("kpiGoalsBar").style.width = `${gPct}%`;
  document.getElementById("goalsSummary").textContent = `${gPct}% Done`;

  const dayKey = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()];
  document.getElementById("kpiFocus").textContent = `${data.weeklyFocus[dayKey] || 0} min`;
  document.getElementById("kpiSessions").textContent = `${data.focusSessions || 0} total sessions`;

  const totP = data.attendance.reduce((a, b) => a + b.present, 0);
  const totC = data.attendance.reduce((a, b) => a + b.total, 0);
  const overallAtt = totC ? Math.round((totP / totC) * 100) : 0;
  document.getElementById("kpiAttendance").textContent = `${overallAtt}%`;

  const pendingDead = data.deadlines.filter(d => !d.done);
  document.getElementById("kpiDeadlines").textContent = pendingDead.length;
  document.getElementById("kpiNextDeadline").textContent = pendingDead.length
    ? `Next: ${pendingDead[0].title} (${daysLeft(pendingDead[0].date)}d)` : "No upcoming deadlines";

  document.getElementById("scheduleList").innerHTML = data.schedule.length
    ? data.schedule.map(s => `<li class="list-item"><div class="item-left"><span class="tag">${s.tag}</span><div><strong>${s.title}</strong><div class="muted small">${s.start} – ${s.end}</div></div></div><button class="btn btn-sm btn-danger" onclick="delSchedule(${s.id})">Delete</button></li>`).join("")
    : `<li class="muted small">No schedule slots added yet.</li>`;
  document.getElementById("dashScheduleList").innerHTML = data.schedule.slice(0, 4).map(s => `<li class="list-item"><span><strong>${s.start}</strong> — ${s.title}</span><span class="tag">${s.tag}</span></li>`).join("") || `<li class="muted small">No classes or study blocks today.</li>`;

  document.getElementById("goalsList").innerHTML = data.goals.length
    ? data.goals.map(g => `<li class="list-item ${g.done ? 'done' : ''}"><div class="item-left"><input type="checkbox" ${g.done ? 'checked' : ''} onchange="toggleGoal(${g.id})" /><strong>${g.text}</strong><span class="tag ${g.priority === 'High' ? 'tag-high' : g.priority === 'Medium' ? 'tag-warn' : 'tag-ok'}">${g.priority}</span></div><button class="btn btn-sm btn-danger" onclick="delGoal(${g.id})">Delete</button></li>`).join("")
    : `<li class="muted small">No daily goals added yet.</li>`;

  document.getElementById("deadlinesList").innerHTML = data.deadlines.length
    ? data.deadlines.map(d => {
      const left = daysLeft(d.date);
      const badge = d.done ? "Done" : left < 0 ? "Overdue" : left === 0 ? "Due Today" : `${left}d left`;
      const cls = d.done ? "tag-ok" : left <= 2 ? "tag-high" : "tag-warn";
      return `<li class="list-item ${d.done ? 'done' : ''}"><div class="item-left"><input type="checkbox" ${d.done ? 'checked' : ''} onchange="toggleDeadline(${d.id})" /><div><strong>${d.title}</strong><div class="muted small">${d.subject} • ${d.date}</div></div></div><div class="item-left"><span class="tag ${cls}">${badge}</span><button class="btn btn-sm btn-danger" onclick="delDeadline(${d.id})">Delete</button></div></li>`;
    }).join("")
    : `<li class="muted small">No deadlines yet.</li>`;
  document.getElementById("dashDeadlineList").innerHTML = pendingDead.slice(0, 4).map(d => `<li class="list-item"><span><strong>${d.title}</strong> <small class="muted">(${d.subject})</small></span><span class="tag tag-warn">${daysLeft(d.date)}d left</span></li>`).join("") || `<li class="muted small">All caught up!</li>`;

  document.getElementById("attendanceGrid").innerHTML = data.attendance.length
    ? data.attendance.map(s => {
      const pct = s.total ? Math.round((s.present / s.total) * 100) : 0;
      const cls = pct >= targetAtt ? "tag-ok" : "tag-high";
      return `<div class="att-card"><div class="att-top"><strong>${s.subject}</strong><span class="tag ${cls}">${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="muted small">Present: ${s.present} / ${s.total} classes</div><div class="att-actions"><button class="btn btn-sm btn-success" onclick="markAtt(${s.id}, true)">+ Present</button><button class="btn btn-sm btn-danger" onclick="markAtt(${s.id}, false)">+ Absent</button><button class="btn btn-sm btn-ghost" onclick="delAtt(${s.id})">Remove</button></div></div>`;
    }).join("")
    : `<div class="card muted small">Add a subject above to start tracking attendance.</div>`;

  const q = (document.getElementById("noteSearch").value || "").toLowerCase();
  const filteredNotes = data.notes.filter(n => n.title.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));
  document.getElementById("notesList").innerHTML = filteredNotes.length
    ? filteredNotes.map(n => `<div class="note-card"><div class="att-top"><strong>${n.title}</strong><span class="tag">${n.subject}</span></div><p>${n.body}</p><button class="btn btn-sm btn-danger" onclick="delNote(${n.id})">Delete</button></div>`).join("")
    : `<p class="muted small">No notes found.</p>`;

  document.getElementById("examGrid").innerHTML = data.exams.length
    ? data.exams.map(ex => {
      const left = daysLeft(ex.date);
      const label = left < 0 ? "Completed" : left === 0 ? "Today!" : `${left} Days Left`;
      const cls = left <= 3 ? "tag-high" : left <= 10 ? "tag-warn" : "tag-ok";
      return `<div class="att-card"><div class="att-top"><strong>${ex.name}</strong><span class="tag ${cls}">${label}</span></div><div class="muted small">Date: ${ex.date}</div><button class="btn btn-sm btn-ghost" onclick="delExam(${ex.id})">Remove</button></div>`;
    }).join("")
    : `<div class="card muted small">Add an upcoming exam above to start countdowns.</div>`;

  document.getElementById("remindersList").innerHTML = data.reminders.length
    ? data.reminders.map(r => `<li class="list-item"><div><strong>${r.title}</strong><div class="muted small">Daily at ${r.time}</div></div><button class="btn btn-sm btn-danger" onclick="delRem(${r.id})">Delete</button></li>`).join("")
    : `<li class="muted small">No reminders set yet.</li>`;
}

function drawBarChart(canvasId, labels, values, maxVal, color) {
  const c = document.getElementById(canvasId);
  if (!c) return;
  const ctx = c.getContext("2d");
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);
  const textColor = document.body.classList.contains("light") ? "#0f172a" : "#e2e8f0";
  const pad = 38, barCount = Math.max(labels.length, 1), slot = (w - pad * 2) / barCount, barW = Math.min(48, slot * 0.6);
  ctx.font = "12px system-ui"; ctx.textAlign = "center";
  labels.forEach((lbl, i) => {
    const val = values[i] || 0, bh = maxVal > 0 ? (val / maxVal) * (h - pad * 2) : 0;
    const x = pad + i * slot + (slot - barW) / 2, y = h - pad - bh;
    ctx.fillStyle = color; ctx.fillRect(x, y, barW, bh);
    ctx.fillStyle = textColor;
    ctx.fillText(String(val), x + barW / 2, y - 6);
    ctx.fillText(lbl.length > 8 ? lbl.slice(0, 7) + "…" : lbl, x + barW / 2, h - pad + 16);
  });
}

function renderCharts() {
  const data = getData();
  const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const vals = days.map(d => data.weeklyFocus[d] || 0);
  const accent = getComputedStyle(document.body).getPropertyValue("--primary").trim() || "#38bdf8";
  drawBarChart("focusChart", days, vals, Math.max(60, ...vals), accent);
  const attLabels = data.attendance.map(a => a.subject);
  const attVals = data.attendance.map(a => a.total ? Math.round((a.present / a.total) * 100) : 0);
  drawBarChart("attendanceChart", attLabels.length ? attLabels : ["None"], attVals.length ? attVals : [0], 100, "#22c55e");
}

const savedSession = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
if (savedSession) loginUser(savedSession);
