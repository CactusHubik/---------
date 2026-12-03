/* ======================= КактусХаб — логика календаря (API) ======================= */
const STORAGE_KEYS = { user: "cactushub_user" };
const API = "/api";

const state = {
  currentDate: new Date(), view: "month", search: "", typeFilter: "all",
  user: null, events: [], categories: [], editingId: null, deletingId: null,
  loading: false,
};

const pad = n => String(n).padStart(2, "0");
const toISODate = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseISODate = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
const addDays = (d,n) => { const r=new Date(d); r.setDate(r.getDate()+n); return r; };
const startOfWeek = d => { const r=new Date(d); const day=(r.getDay()+6)%7; r.setDate(r.getDate()-day); r.setHours(0,0,0,0); return r; };
const startOfMonth = d => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth   = d => new Date(d.getFullYear(), d.getMonth()+1, 0);
const sameDay = (a,b) => a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();

const MONTHS_RU = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const WEEKDAYS_RU = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
const WEEKDAYS_FULL_RU = ["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];

/* ---------- API ---------- */
async function apiGet(path) {
  const r = await fetch(API + path);
  if (!r.ok) throw new Error(`GET ${path} → ${r.status}`);
  return r.json();
}
async function apiSend(method, path, body) {
  const r = await fetch(API + path, {
    method, headers: {"Content-Type":"application/json"},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}`);
  return r.status === 204 ? null : r.json();
}

async function loadData() {
  state.loading = true;
  try {
    const [events, categories] = await Promise.all([apiGet("/events"), apiGet("/categories")]);
    state.events = events.map(normalizeEvent);
    state.categories = categories;
    state.user = JSON.parse(localStorage.getItem(STORAGE_KEYS.user) || "null");
  } catch (e) {
    showToast("Не удалось загрузить данные: " + e.message);
    state.events = [];
  } finally {
    state.loading = false;
  }
}

function normalizeEvent(e) {
  return {
    id: e.id ?? crypto.randomUUID(),
    owner: e.owner ?? "user@example.com",
    title: typeof e.title === "string" && e.title.trim() ? e.title : "(без названия)",
    date: e.date ?? toISODate(new Date()),
    start: e.start ?? "00:00",
    end: e.end ?? "00:01",
    type: ["Работа","Личное","Учёба"].includes(e.type) ? e.type : "Личное",
    categoryId: Number(e.categoryId) || null,
    place: typeof e.place === "string" ? e.place : "",
    description: typeof e.description === "string" ? e.description : "",
    reminder: !!e.reminder,
  };
}

const createEvent = ev => apiSend("POST",  "/events", ev);
const updateEvent = ev => apiSend("PATCH", `/events/${ev.id}`, ev);
const deleteEvent = id => apiSend("DELETE", `/events/${id}`);

function saveUser() { localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(state.user)); }

/* ---------- Уведомления ---------- */
let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.classList.add("hidden"), 2500);
}

/* ---------- Фильтрация ---------- */
function getVisibleEvents() {
  if (!state.user) return [];
  const q = state.search.trim().toLowerCase();
  return state.events
    .filter(e => e.owner === state.user.email)
    .filter(e => state.typeFilter === "all" || e.type === state.typeFilter)
    .filter(e => !q || e.title.toLowerCase().includes(q))
    .sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
}
function eventsForDate(d) { return getVisibleEvents().filter(e => e.date === d); }

/* ---------- Рендер ---------- */
function render() {
  renderHeader(); renderPeriodTitle();
  const cal = document.getElementById("calendar");
  cal.className = `calendar ${state.view}-view`;
  cal.innerHTML = "";
  if (state.loading) {
    const s = document.createElement("div"); s.className="empty-state"; s.textContent="Загрузка…";
    cal.appendChild(s);
  } else if (state.view === "month") renderMonth(cal);
  else if (state.view === "week") renderWeek(cal);
  else renderDay(cal);
  renderEventsList();
}

function renderHeader() {
  document.getElementById("userInfo").textContent = state.user ? state.user.email : "Гость";
  document.getElementById("loginBtn").classList.toggle("hidden", !!state.user);
  document.getElementById("logoutBtn").classList.toggle("hidden", !state.user);
  document.getElementById("addEventBtn").disabled = !state.user;
}

function renderPeriodTitle() {
  const d = state.currentDate, el = document.getElementById("currentPeriod");
  if (state.view === "day") el.textContent = `${d.getDate()} ${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}, ${WEEKDAYS_FULL_RU[(d.getDay()+6)%7]}`;
  else if (state.view === "week") {
    const s = startOfWeek(d), e = addDays(s,6);
    el.textContent = `${s.getDate()} ${MONTHS_RU[s.getMonth()]} — ${e.getDate()} ${MONTHS_RU[e.getMonth()]} ${e.getFullYear()}`;
  } else el.textContent = `${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}`;
}

function renderMonth(c) {
  const wd = document.createElement("div"); wd.className="weekdays";
  WEEKDAYS_RU.forEach(w=>{ const el=document.createElement("div"); el.textContent=w; wd.appendChild(el); });
  c.appendChild(wd);
  const days = document.createElement("div"); days.className="days";
  const first = startOfMonth(state.currentDate), last = endOfMonth(state.currentDate);
  const off = (first.getDay()+6)%7, gridStart = addDays(first,-off);
  const total = Math.ceil((off + last.getDate())/7)*7;
  for (let i=0;i<total;i++) {
    const date = addDays(gridStart,i), ds = toISODate(date);
    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (date.getMonth() !== state.currentDate.getMonth()) cell.classList.add("other-month");
    if (sameDay(date,new Date())) cell.classList.add("today");
    cell.dataset.date = ds;
    const num = document.createElement("div"); num.className="day-number"; num.textContent=date.getDate(); cell.appendChild(num);
    eventsForDate(ds).forEach(ev => {
      const chip = document.createElement("span");
      chip.className = `event-chip type-${ev.type}`;
      chip.textContent = `${ev.start} ${ev.title}`;
      chip.title = `${ev.title} (${ev.start}–${ev.end})`;
      chip.addEventListener("click", e => { e.stopPropagation(); openEventModal(ev); });
      cell.appendChild(chip);
    });
    cell.addEventListener("click", () => state.user ? openEventModal(null, ds) : showToast("Войдите, чтобы создавать события"));
    days.appendChild(cell);
  }
  c.appendChild(days);
}

function renderWeek(c) {
  const start = startOfWeek(state.currentDate), grid = document.createElement("div");
  grid.className = "week-grid";
  for (let i=0;i<7;i++) {
    const date = addDays(start,i), ds = toISODate(date);
    const col = document.createElement("div"); col.className="week-day-cell";
    const h = document.createElement("div"); h.className="week-day-header"; h.textContent=`${WEEKDAYS_RU[i]}, ${date.getDate()}`; col.appendChild(h);
    eventsForDate(ds).forEach(ev => {
      const chip = document.createElement("span");
      chip.className = `event-chip type-${ev.type}`;
      chip.textContent = `${ev.start} ${ev.title}`;
      chip.addEventListener("click", () => openEventModal(ev));
      col.appendChild(chip);
    });
    grid.appendChild(col);
  }
  c.appendChild(grid);
}

function renderDay(c) {
  const ds = toISODate(state.currentDate), col = document.createElement("div"); col.className="day-column";
  for (let h=0; h<24; h++) {
    const row = document.createElement("div"); row.className="hour-row";
    const lab = document.createElement("div"); lab.className="hour-label"; lab.textContent=`${pad(h)}:00`; row.appendChild(lab);
    const wrap = document.createElement("div"); wrap.className="hour-events";
    eventsForDate(ds).filter(ev => Number(ev.start.split(":")[0]) === h).forEach(ev => {
      const chip = document.createElement("span");
      chip.className = `event-chip type-${ev.type}`;
      chip.textContent = `${ev.start}–${ev.end} ${ev.title}`;
      chip.addEventListener("click", () => openEventModal(ev));
      wrap.appendChild(chip);
    });
    row.appendChild(wrap); col.appendChild(row);
  }
  c.appendChild(col);
}

function renderEventsList() {
  const list = document.getElementById("eventsList"); list.innerHTML = "";
  const from = state.view==="day" ? state.currentDate : state.view==="week" ? startOfWeek(state.currentDate) : startOfMonth(state.currentDate);
  const to   = state.view==="day" ? state.currentDate : state.view==="week" ? addDays(startOfWeek(state.currentDate),6) : endOfMonth(state.currentDate);
  const events = getVisibleEvents().filter(ev => {
    const d = parseISODate(ev.date);
    return d >= new Date(from.getFullYear(),from.getMonth(),from.getDate()) &&
           d <= new Date(to.getFullYear(),to.getMonth(),to.getDate());
  });
  if (!events.length) {
    const empty = document.createElement("div"); empty.className="empty-state";
    empty.textContent = state.user ? "События не найдены" : "Войдите, чтобы увидеть свои события";
    list.appendChild(empty); return;
  }
  events.forEach(ev => {
    const cat = state.categories.find(c => c.id === ev.categoryId);
    const card = document.createElement("div"); card.className = `event-card type-${ev.type}`;
    const main = document.createElement("div"); main.className="event-card-main";
    main.innerHTML = `
      <div class="event-card-title">${escapeHtml(ev.title)}</div>
      <div class="event-card-meta">
        ${ev.date} · ${ev.start}–${ev.end}${ev.place ? " · "+escapeHtml(ev.place) : ""} · ${ev.type}
        ${cat ? " · "+escapeHtml(cat.name) : ""}
        ${ev.reminder ? " · 🔔" : ""}
      </div>`;
    card.appendChild(main);
    const actions = document.createElement("div"); actions.className="event-card-actions";
    const editBtn = document.createElement("button"); editBtn.className="btn"; editBtn.textContent="Изменить";
    editBtn.addEventListener("click", () => openEventModal(ev));
    const delBtn = document.createElement("button"); delBtn.className="btn btn-danger"; delBtn.textContent="Удалить";
    delBtn.addEventListener("click", () => openConfirmDelete(ev));
    actions.append(editBtn, delBtn); card.appendChild(actions);
    list.appendChild(card);
  });
}

function escapeHtml(s) {
  return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}

function findOverlap(ev) {
  return getVisibleEvents().find(e => e.id!==ev.id && e.date===ev.date && e.start<ev.end && ev.start<e.end);
}

/* ---------- Модальные окна ---------- */
function openLoginModal(){ document.getElementById("loginForm").reset(); document.getElementById("loginError").textContent=""; document.getElementById("loginModal").classList.remove("hidden"); }
function closeLoginModal(){ document.getElementById("loginModal").classList.add("hidden"); }

function openEventModal(ev, presetDate) {
  if (!state.user) return showToast("Войдите, чтобы создавать события");
  state.editingId = ev ? ev.id : null;
  document.getElementById("eventModalTitle").textContent = ev ? "Редактировать событие" : "Новое событие";
  document.getElementById("eventError").textContent = "";
  document.getElementById("eventId").value = ev?.id || "";
  document.getElementById("eventTitle").value = ev?.title || "";
  document.getElementById("eventDate").value = ev?.date || presetDate || toISODate(state.currentDate);
  document.getElementById("eventStart").value = ev?.start || "10:00";
  document.getElementById("eventEnd").value = ev?.end || "11:00";
  document.getElementById("eventType").value = ev?.type || "Работа";
  document.getElementById("eventPlace").value = ev?.place || "";
  document.getElementById("eventDescription").value = ev?.description || "";
  document.getElementById("eventReminder").checked = !!ev?.reminder;
  document.getElementById("eventModal").classList.remove("hidden");
}
function closeEventModal(){ document.getElementById("eventModal").classList.add("hidden"); state.editingId=null; }

function openConfirmDelete(ev) {
  state.deletingId = ev.id;
  document.getElementById("confirmText").textContent = `Событие «${ev.title}» (${ev.date}, ${ev.start}–${ev.end}) будет удалено.`;
  document.getElementById("confirmModal").classList.remove("hidden");
}
function closeConfirmDelete(){ document.getElementById("confirmModal").classList.add("hidden"); state.deletingId=null; }

/* ---------- Напоминания ---------- */
function scheduleReminder(ev) {
  if (!ev.reminder) return;
  const when = new Date(`${ev.date}T${ev.start}:00`); when.setMinutes(when.getMinutes()-15);
  const delay = when.getTime()-Date.now();
  if (delay <= 0 || delay > 2147483647) return;
  setTimeout(() => {
    if (Notification.permission === "granted") new Notification("КактусХаб: напоминание", { body: `${ev.title} — через 15 минут (${ev.start})` });
    else showToast(`🔔 ${ev.title} через 15 минут`);
  }, delay);
}

/* ---------- Обработчики ---------- */
function bindEvents() {
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (state.view==="day") state.currentDate = addDays(state.currentDate,-1);
    else if (state.view==="week") state.currentDate = addDays(state.currentDate,-7);
    else state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth()-1, 1);
    render();
  });
  document.getElementById("nextBtn").addEventListener("click", () => {
    if (state.view==="day") state.currentDate = addDays(state.currentDate,1);
    else if (state.view==="week") state.currentDate = addDays(state.currentDate,7);
    else state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth()+1, 1);
    render();
  });
  document.getElementById("todayBtn").addEventListener("click", () => { state.currentDate = new Date(); render(); });

  document.querySelectorAll(".view-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".view-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active"); state.view = btn.dataset.view; render();
  }));

  document.getElementById("searchInput").addEventListener("input", e => { state.search = e.target.value; renderEventsList(); });
  document.getElementById("typeFilter").addEventListener("change", e => { state.typeFilter = e.target.value; render(); });

  document.getElementById("loginBtn").addEventListener("click", openLoginModal);
  document.getElementById("cancelLogin").addEventListener("click", closeLoginModal);
  document.getElementById("loginForm").addEventListener("submit", e => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    if (password.length < 8) { document.getElementById("loginError").textContent = "Пароль должен содержать не менее 8 символов"; return; }
    state.user = { email }; saveUser(); closeLoginModal(); render(); showToast("Вы вошли как " + email);
  });

  document.getElementById("logoutBtn").addEventListener("click", () => { state.user = null; saveUser(); render(); showToast("Вы вышли из системы"); });
  document.getElementById("addEventBtn").addEventListener("click", () => openEventModal(null));
  document.getElementById("cancelEvent").addEventListener("click", closeEventModal);

  document.getElementById("eventForm").addEventListener("submit", async e => {
    e.preventDefault();
    const errEl = document.getElementById("eventError"); errEl.textContent = "";
    const title = document.getElementById("eventTitle").value.trim();
    const date = document.getElementById("eventDate").value;
    const start = document.getElementById("eventStart").value;
    const end = document.getElementById("eventEnd").value;
    const type = document.getElementById("eventType").value;
    const place = document.getElementById("eventPlace").value.trim();
    const description = document.getElementById("eventDescription").value.trim();
    const reminder = document.getElementById("eventReminder").checked;
    if (!title) return (errEl.textContent = "Название обязательно");
    if (!date) return (errEl.textContent = "Дата обязательна");
    if (!start || !end) return (errEl.textContent = "Время обязательно");
    if (end <= start) return (errEl.textContent = "Окончание должно быть позже начала");

    const categoryId = state.categories.find(c => c.name === mapTypeToCategory(type))?.id ?? null;
    const candidate = {
      id: state.editingId || crypto.randomUUID(),
      owner: state.user.email, title, date, start, end, type, categoryId,
      place, description, reminder,
    };
    const overlap = findOverlap(candidate);
    if (overlap && !confirm(`Пересечение с «${overlap.title}» (${overlap.start}–${overlap.end}). Сохранить?`)) return;

    try {
      if (state.editingId) await updateEvent(candidate); else await createEvent(candidate);
      await loadData(); scheduleReminder(candidate); closeEventModal(); render();
      showToast(state.editingId ? "Событие обновлено" : "Событие создано");
    } catch (err) {
      errEl.textContent = "Ошибка сохранения: " + err.message;
    }
  });

  document.getElementById("cancelDelete").addEventListener("click", closeConfirmDelete);
  document.getElementById("confirmDelete").addEventListener("click", async () => {
    if (!state.deletingId) return;
    try {
      await deleteEvent(state.deletingId);
      await loadData(); closeConfirmDelete(); render(); showToast("Событие удалено");
    } catch (err) { showToast("Ошибка удаления: " + err.message); closeConfirmDelete(); }
  });

  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", e => {
    if (e.target === m) {
      if (m.id==="loginModal") closeLoginModal();
      if (m.id==="eventModal") closeEventModal();
      if (m.id==="confirmModal") closeConfirmDelete();
    }
  }));
}

function mapTypeToCategory(type) {
  return type === "Работа" ? "Рабочие встречи" : type === "Учёба" ? "Учёба" : "Личное время";
}

/* ---------- Инициализация ---------- */
async function init() {
  await loadData();
  bindEvents();
  render();
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(()=>{});
  state.events.forEach(scheduleReminder);
}
document.addEventListener("DOMContentLoaded", init);