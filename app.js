/* =======================
   КактусХаб — логика календаря
   ======================= */

const STORAGE_KEYS = {
  events: "cactushub_events",
  user: "cactushub_user",
};

// ---------- Состояние ----------
const state = {
  currentDate: new Date(),
  view: "month", // day | week | month
  search: "",
  typeFilter: "all",
  user: null,
  events: [],
  editingId: null,
  deletingId: null,
};

// ---------- Утилиты дат ----------
const pad = (n) => String(n).padStart(2, "0");
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISODate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};
const startOfWeek = (d) => {
  const r = new Date(d);
  const day = (r.getDay() + 6) % 7; // понедельник = 0
  r.setDate(r.getDate() - day);
  r.setHours(0, 0, 0, 0);
  return r;
};
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const MONTHS_RU = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];
const WEEKDAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const WEEKDAYS_FULL_RU = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];

// ---------- Хранилище ----------
function loadData() {
  try {
    state.events = JSON.parse(localStorage.getItem(STORAGE_KEYS.events) || "[]");
    state.user = JSON.parse(localStorage.getItem(STORAGE_KEYS.user) || "null");
  } catch {
    state.events = [];
    state.user = null;
  }
}

function saveEvents() {
  localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(state.events));
}

function saveUser() {
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(state.user));
}

// ---------- Уведомления ----------
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2500);
}

// ---------- Фильтрация событий ----------
function getVisibleEvents() {
  if (!state.user) return [];
  const q = state.search.trim().toLowerCase();
  return state.events
    .filter((e) => e.owner === state.user.email)
    .filter((e) => state.typeFilter === "all" || e.type === state.typeFilter)
    .filter((e) => !q || e.title.toLowerCase().includes(q))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

function eventsForDate(dateStr) {
  return getVisibleEvents().filter((e) => e.date === dateStr);
}

// ---------- Отрисовка календаря ----------
function render() {
  renderHeader();
  renderPeriodTitle();
  const calendar = document.getElementById("calendar");
  calendar.className = `calendar ${state.view}-view`;
  calendar.innerHTML = "";

  if (state.view === "month") renderMonth(calendar);
  else if (state.view === "week") renderWeek(calendar);
  else renderDay(calendar);

  renderEventsList();
}

function renderHeader() {
  document.getElementById("userInfo").textContent = state.user ? state.user.email : "Гость";
  document.getElementById("loginBtn").classList.toggle("hidden", !!state.user);
  document.getElementById("logoutBtn").classList.toggle("hidden", !state.user);
  document.getElementById("addEventBtn").disabled = !state.user;
}

function renderPeriodTitle() {
  const d = state.currentDate;
  const el = document.getElementById("currentPeriod");
  if (state.view === "day") {
    el.textContent = `${d.getDate()} ${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}, ${WEEKDAYS_FULL_RU[(d.getDay() + 6) % 7]}`;
  } else if (state.view === "week") {
    const start = startOfWeek(d);
    const end = addDays(start, 6);
    el.textContent = `${start.getDate()} ${MONTHS_RU[start.getMonth()]} — ${end.getDate()} ${MONTHS_RU[end.getMonth()]} ${end.getFullYear()}`;
  } else {
    el.textContent = `${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}`;
  }
}

function renderMonth(container) {
  const weekdays = document.createElement("div");
  weekdays.className = "weekdays";
  WEEKDAYS_RU.forEach((w) => {
    const el = document.createElement("div");
    el.textContent = w;
    weekdays.appendChild(el);
  });
  container.appendChild(weekdays);

  const days = document.createElement("div");
  days.className = "days";

  const first = startOfMonth(state.currentDate);
  const last = endOfMonth(state.currentDate);
  const startOffset = (first.getDay() + 6) % 7; // пн=0
  const gridStart = addDays(first, -startOffset);
  const totalCells = Math.ceil((startOffset + last.getDate()) / 7) * 7;

  for (let i = 0; i < totalCells; i++) {
    const date = addDays(gridStart, i);
    const dateStr = toISODate(date);
    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (date.getMonth() !== state.currentDate.getMonth()) cell.classList.add("other-month");
    if (sameDay(date, new Date())) cell.classList.add("today");
    cell.dataset.date = dateStr;

    const num = document.createElement("div");
    num.className = "day-number";
    num.textContent = date.getDate();
    cell.appendChild(num);

    eventsForDate(dateStr).forEach((ev) => {
      const chip = document.createElement("span");
      chip.className = `event-chip type-${ev.type}`;
      chip.textContent = `${ev.start} ${ev.title}`;
      chip.title = `${ev.title} (${ev.start}–${ev.end})`;
      chip.addEventListener("click", (e) => {
        e.stopPropagation();
        openEventModal(ev);
      });
      cell.appendChild(chip);
    });

    cell.addEventListener("click", () => {
      if (!state.user) return showToast("Войдите, чтобы создавать события");
      openEventModal(null, dateStr);
    });

    days.appendChild(cell);
  }
  container.appendChild(days);
}

function renderWeek(container) {
  const start = startOfWeek(state.currentDate);
  const grid = document.createElement("div");
  grid.className = "week-grid";

  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const dateStr = toISODate(date);
    const col = document.createElement("div");
    col.className = "week-day-cell";

    const header = document.createElement("div");
    header.className = "week-day-header";
    header.textContent = `${WEEKDAYS_RU[i]}, ${date.getDate()}`;
    col.appendChild(header);

    eventsForDate(dateStr).forEach((ev) => {
      const chip = document.createElement("span");
      chip.className = `event-chip type-${ev.type}`;
      chip.textContent = `${ev.start} ${ev.title}`;
      chip.addEventListener("click", () => openEventModal(ev));
      col.appendChild(chip);
    });

    grid.appendChild(col);
  }
  container.appendChild(grid);
}

function renderDay(container) {
  const dateStr = toISODate(state.currentDate);
  const column = document.createElement("div");
  column.className = "day-column";

  for (let h = 0; h < 24; h++) {
    const row = document.createElement("div");
    row.className = "hour-row";

    const label = document.createElement("div");
    label.className = "hour-label";
    label.textContent = `${pad(h)}:00`;
    row.appendChild(label);

    const eventsWrap = document.createElement("div");
    eventsWrap.className = "hour-events";

    eventsForDate(dateStr)
      .filter((ev) => Number(ev.start.split(":")[0]) === h)
      .forEach((ev) => {
        const chip = document.createElement("span");
        chip.className = `event-chip type-${ev.type}`;
        chip.textContent = `${ev.start}–${ev.end} ${ev.title}`;
        chip.addEventListener("click", () => openEventModal(ev));
        eventsWrap.appendChild(chip);
      });

    row.appendChild(eventsWrap);
    column.appendChild(row);
  }
  container.appendChild(column);
}

function renderEventsList() {
  const list = document.getElementById("eventsList");
  list.innerHTML = "";

  const from = state.view === "day" ? state.currentDate
    : state.view === "week" ? startOfWeek(state.currentDate)
    : startOfMonth(state.currentDate);
  const to = state.view === "day" ? state.currentDate
    : state.view === "week" ? addDays(startOfWeek(state.currentDate), 6)
    : endOfMonth(state.currentDate);

  const events = getVisibleEvents().filter((ev) => {
    const d = parseISODate(ev.date);
    return d >= new Date(from.getFullYear(), from.getMonth(), from.getDate()) &&
           d <= new Date(to.getFullYear(), to.getMonth(), to.getDate());
  });

  if (!events.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = state.user ? "События не найдены" : "Войдите, чтобы увидеть свои события";
    list.appendChild(empty);
    return;
  }

  events.forEach((ev) => {
    const card = document.createElement("div");
    card.className = `event-card type-${ev.type}`;

    const main = document.createElement("div");
    main.className = "event-card-main";
    main.innerHTML = `
      <div class="event-card-title">${escapeHtml(ev.title)}</div>
      <div class="event-card-meta">
        ${ev.date} · ${ev.start}–${ev.end}${ev.place ? " · " + escapeHtml(ev.place) : ""} · ${ev.type}
        ${ev.reminder ? " · 🔔 напоминание" : ""}
      </div>
    `;
    card.appendChild(main);

    const actions = document.createElement("div");
    actions.className = "event-card-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "btn";
    editBtn.textContent = "Изменить";
    editBtn.addEventListener("click", () => openEventModal(ev));

    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-danger";
    delBtn.textContent = "Удалить";
    delBtn.addEventListener("click", () => openConfirmDelete(ev));

    actions.append(editBtn, delBtn);
    card.appendChild(actions);
    list.appendChild(card);
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// ---------- Пересечение событий ----------
function findOverlap(event) {
  return getVisibleEvents().find(
    (e) =>
      e.id !== event.id &&
      e.date === event.date &&
      e.start < event.end &&
      event.start < e.end
  );
}

// ---------- Модальные окна ----------
function openLoginModal() {
  document.getElementById("loginForm").reset();
  document.getElementById("loginError").textContent = "";
  document.getElementById("loginModal").classList.remove("hidden");
}

function closeLoginModal() {
  document.getElementById("loginModal").classList.add("hidden");
}

function openEventModal(event, presetDate) {
  if (!state.user) return showToast("Войдите, чтобы создавать события");
  state.editingId = event ? event.id : null;
  document.getElementById("eventModalTitle").textContent = event ? "Редактировать событие" : "Новое событие";
  document.getElementById("eventError").textContent = "";

  document.getElementById("eventId").value = event?.id || "";
  document.getElementById("eventTitle").value = event?.title || "";
  document.getElementById("eventDate").value = event?.date || presetDate || toISODate(state.currentDate);
  document.getElementById("eventStart").value = event?.start || "10:00";
  document.getElementById("eventEnd").value = event?.end || "11:00";
  document.getElementById("eventType").value = event?.type || "Работа";
  document.getElementById("eventPlace").value = event?.place || "";
  document.getElementById("eventDescription").value = event?.description || "";
  document.getElementById("eventReminder").checked = !!event?.reminder;

  document.getElementById("eventModal").classList.remove("hidden");
}

function closeEventModal() {
  document.getElementById("eventModal").classList.add("hidden");
  state.editingId = null;
}

function openConfirmDelete(event) {
  state.deletingId = event.id;
  document.getElementById("confirmText").textContent =
    `Событие «${event.title}» (${event.date}, ${event.start}–${event.end}) будет удалено.`;
  document.getElementById("confirmModal").classList.remove("hidden");
}

function closeConfirmDelete() {
  document.getElementById("confirmModal").classList.add("hidden");
  state.deletingId = null;
}

// ---------- Напоминания ----------
function scheduleReminder(event) {
  if (!event.reminder) return;
  const when = new Date(`${event.date}T${event.start}:00`);
  when.setMinutes(when.getMinutes() - 15);
  const delay = when.getTime() - Date.now();
  if (delay <= 0 || delay > 2147483647) return;
  setTimeout(() => {
    if (Notification.permission === "granted") {
      new Notification("КактусХаб: напоминание", {
        body: `${event.title} — через 15 минут (${event.start})`,
      });
    } else {
      showToast(`🔔 Напоминание: ${event.title} через 15 минут`);
    }
  }, delay);
}

// ---------- Обработчики ----------
function bindEvents() {
  // Навигация
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (state.view === "day") state.currentDate = addDays(state.currentDate, -1);
    else if (state.view === "week") state.currentDate = addDays(state.currentDate, -7);
    else state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth() - 1, 1);
    render();
  });
  document.getElementById("nextBtn").addEventListener("click", () => {
    if (state.view === "day") state.currentDate = addDays(state.currentDate, 1);
    else if (state.view === "week") state.currentDate = addDays(state.currentDate, 7);
    else state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth() + 1, 1);
    render();
  });
  document.getElementById("todayBtn").addEventListener("click", () => {
    state.currentDate = new Date();
    render();
  });

  // Переключение режимов
  document.querySelectorAll(".view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.view = btn.dataset.view;
      render();
    });
  });

  // Поиск и фильтр
  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderEventsList();
  });
  document.getElementById("typeFilter").addEventListener("change", (e) => {
    state.typeFilter = e.target.value;
    render();
  });

  // Вход
  document.getElementById("loginBtn").addEventListener("click", openLoginModal);
  document.getElementById("cancelLogin").addEventListener("click", closeLoginModal);
  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    if (password.length < 8) {
      document.getElementById("loginError").textContent = "Пароль должен содержать не менее 8 символов";
      return;
    }
    state.user = { email };
    saveUser();
    closeLoginModal();
    render();
    showToast("Вы вошли как " + email);
  });

  // Выход
  document.getElementById("logoutBtn").addEventListener("click", () => {
    state.user = null;
    saveUser();
    render();
    showToast("Вы вышли из системы");
  });

  // Создание события
  document.getElementById("addEventBtn").addEventListener("click", () => openEventModal(null));

  // Форма события
  document.getElementById("cancelEvent").addEventListener("click", closeEventModal);
  document.getElementById("eventForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("eventError");
    errorEl.textContent = "";

    const title = document.getElementById("eventTitle").value.trim();
    const date = document.getElementById("eventDate").value;
    const start = document.getElementById("eventStart").value;
    const end = document.getElementById("eventEnd").value;
    const type = document.getElementById("eventType").value;
    const place = document.getElementById("eventPlace").value.trim();
    const description = document.getElementById("eventDescription").value.trim();
    const reminder = document.getElementById("eventReminder").checked;

    if (!title) return (errorEl.textContent = "Название обязательно");
    if (!date) return (errorEl.textContent = "Дата обязательна");
    if (!start || !end) return (errorEl.textContent = "Время начала и окончания обязательно");
    if (end <= start) return (errorEl.textContent = "Время окончания должно быть позже времени начала");

    const candidate = {
      id: state.editingId || crypto.randomUUID(),
      owner: state.user.email,
      title, date, start, end, type, place, description, reminder,
    };

    const overlap = findOverlap(candidate);
    if (overlap) {
      const proceed = confirm(
        `Пересечение с событием «${overlap.title}» (${overlap.start}–${overlap.end}).\nСохранить всё равно?`
      );
      if (!proceed) return;
    }

    if (state.editingId) {
      const idx = state.events.findIndex((x) => x.id === state.editingId);
      if (idx !== -1) state.events[idx] = candidate;
    } else {
      state.events.push(candidate);
    }

    saveEvents();
    scheduleReminder(candidate);
    closeEventModal();
    render();
    showToast(state.editingId ? "Событие обновлено" : "Событие создано");
  });

  // Удаление
  document.getElementById("cancelDelete").addEventListener("click", closeConfirmDelete);
  document.getElementById("confirmDelete").addEventListener("click", () => {
    if (!state.deletingId) return;
    state.events = state.events.filter((e) => e.id !== state.deletingId);
    saveEvents();
    closeConfirmDelete();
    render();
    showToast("Событие удалено");
  });

  // Закрытие по клику на фон
  document.querySelectorAll(".modal").forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        if (modal.id === "loginModal") closeLoginModal();
        if (modal.id === "eventModal") closeEventModal();
        if (modal.id === "confirmModal") closeConfirmDelete();
      }
    });
  });
}

// ---------- Инициализация ----------
function init() {
  loadData();
  bindEvents();
  render();

  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }

  state.events.forEach(scheduleReminder);
}

document.addEventListener("DOMContentLoaded", init);