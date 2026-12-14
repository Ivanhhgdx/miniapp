const teacherFullNames = {
  "Шелихова С. В.": "Шелихова Светлана Викторовна",
  "Подпорина Н. М.": "Подпорина Наталья Михайловна",
  "Федченко Д. П.": "Федченко Дмитрий Петрович",
  "Лозовой А. А.": "Лозовой Александр Александрович",
  "Кубрикова А. С.": "Кубрикова Анна Сергеевна",
  "Осипов В. В.": "Осипов Владимир Владимирович",
  "Логунова О. В.": "Логунова Ольга Викторовна",
  "Золотова О. П.": "Золотова Ольга Павловна",
  "Летунова О. В.": "Летунова Ольга Владимировна",
  "Карпов Е. С.": "Карпов Евгений Сергеевич",
  "Селиванова А. С.": "Селиванова Анастасия Сергеевна",
  "Кузнецов А. А.": "Кузнецов Александр Алексеевич"
};

function expandTeacherNames(text) {
  return Object.entries(teacherFullNames).reduce((value, [shortName, name]) =>
    value.split(shortName).join(name), text);
}

const dayOrder = [
  "ПОНЕДЕЛЬНИК",
  "ВТОРНИК",
  "СРЕДА",
  "ЧЕТВЕРГ",
  "ПЯТНИЦА",
  "СУББОТА",
];

const state = {
  week: 1,
  day: dayOrder[0],
  data: null,
  session: null,
  view: "day",
};

const weekButtons = document.querySelectorAll(".week-btn");
const themeCycle = document.getElementById("themeCycle");
const viewButtons = document.querySelectorAll(".view-btn");
const dayChips = document.getElementById("dayChips");
const classesWrap = document.getElementById("classes");
const classesPanel = classesWrap.closest(".panel");
const weekPanel = document.getElementById("weekPanel");
const weekClasses = document.getElementById("weekClasses");
const sessionWrap = document.getElementById("session");
const daySummary = document.getElementById("daySummary");
const todayHint = document.getElementById("todayHint");
const groupName = document.getElementById("groupName");
const todayLabel = document.getElementById("todayLabel");
const todayDate = document.getElementById("todayDate");
const nextClassTitle = document.getElementById("nextClassTitle");
const nextClassMeta = document.getElementById("nextClassMeta");
const nextLabel = document.getElementById("nextLabel");
const schedulePanels = document.querySelectorAll(".schedule-panel");
const sessionPanel = document.getElementById("sessionPanel");
const subgroupButtons = document.querySelectorAll(".subgroup-btn");
const subgroupToggle = document.getElementById("subgroupToggle");
const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");
const searchClear = document.getElementById("searchClear");
const examModal = document.getElementById("examModal");
const examBackdrop = document.getElementById("examBackdrop");
const examClose = document.getElementById("examClose");
const examTitle = document.getElementById("examTitle");
const examBody = document.getElementById("examBody");

const THEME_KEY = "schedule_theme";
const VIEW_KEY = "schedule_view";
const SUBGROUP_KEY = "schedule_subgroup";

const examMaterials = {
  "Введение в высшую математику": {
    themes: ["Пределы и производные", "Интегралы", "Ряды и простые уравнения"],
    materials: ["Конспект лекций", "Сборник задач", "Чек-лист формул"],
    tips: ["Прорешать типовые задачи", "Собрать шпаргалку формул"],
  },
  "История России": {
    themes: ["Основные эпохи", "Ключевые реформы", "Исторические личности"],
    materials: ["Конспект лекций", "Краткий план ответа", "Таймлайн событий"],
    tips: ["Учить даты блоками", "Готовить ответы по билетам"],
  },
  "Механика": {
    themes: ["Кинематика", "Динамика", "Законы сохранения"],
    materials: ["Лекции", "Практикум", "Типовые задачи"],
    tips: ["Решить 10 задач по каждой теме", "Повторить формулы"],
  },
  "Введение в технику физического эксперимента": {
    themes: ["Погрешности", "Методы измерений", "Обработка данных"],
    materials: ["Методичка", "Лабораторные отчеты", "Список терминов"],
    tips: ["Повторить обозначения", "Подготовить шаблон отчета"],
  },
};

const AUTO_WEEK_START = new Date(2026, 7, 31);
const AUTO_WEEK_AT_START = 1;

function getUtcDayNumber(date) {
  // Compute by calendar date parts (stable across DST transitions).
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function getAutoWeekNumber() {
  const diffDays = getUtcDayNumber(new Date()) - getUtcDayNumber(AUTO_WEEK_START);
  const weeksSince = Math.floor(diffDays / 7);
  const parity = ((weeksSince % 2) + 2) % 2;
  return parity === 0 ? AUTO_WEEK_AT_START : 3 - AUTO_WEEK_AT_START;
}

function setWeek(week) {
  state.week = week;
  weekButtons.forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.week) === week);
  });
  toggleView("schedule");
  renderClasses();
  renderWeek();
}

function toggleView(view) {
  const isSession = view === "session";
  schedulePanels.forEach((panel) => panel.classList.toggle("is-hidden", isSession));
  sessionPanel.classList.toggle("is-hidden", !isSession);
  subgroupToggle.classList.toggle("is-hidden", isSession);
  localStorage.setItem(VIEW_KEY, view);
  if (isSession) {
    weekPanel.classList.add("is-hidden");
    classesPanel.classList.add("is-hidden");
    dayChips.classList.add("is-hidden");
  } else {
    setScheduleView(state.view);
  }
}

function setDay(day) {
  state.day = day;
  [...dayChips.children].forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.day === day);
  });
  todayHint.textContent = "";
  renderClasses();
}

function parseStartMinutes(timeRange) {
  if (!timeRange) return 0;
  const [start] = timeRange.split("-");
  const [h, m] = start.split(":").map(Number);
  return h * 60 + m;
}

function parseEndMinutes(timeRange) {
  if (!timeRange) return 0;
  const parts = timeRange.split("-");
  if (parts.length < 2) return parseStartMinutes(timeRange);
  const [h, m] = parts[1].split(":").map(Number);
  return h * 60 + m;
}

function getProgressPercent(startMinutes, endMinutes, nowMinutes) {
  if (endMinutes <= startMinutes) return 0;
  if (nowMinutes <= startMinutes) return 0;
  if (nowMinutes >= endMinutes) return 100;
  return Math.round(((nowMinutes - startMinutes) / (endMinutes - startMinutes)) * 100);
}

function normalizeLines(text) {
  return text
    .split("\n")
    .map((line) => expandTeacherNames(line.trim()))
    .filter(Boolean);
}

function splitEntry(raw) {
  const lines = normalizeLines(raw);
  return {
    title: lines[0] || "Без названия",
    details: lines.slice(1),
  };
}

function splitEntrySegments(raw) {
  const lines = normalizeLines(raw);
  const segments = [];
  if (!lines.length) {
    return [{ title: "Без названия", details: [] }];
  }
  let current = { title: lines[0] || "Без названия", details: [] };
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    const prevLine = lines[i - 1];
    const prevHasMarker = /\s*-\s*[12]\s*$/.test(prevLine);
    const startsNewTitle = prevHasMarker && !line.toLowerCase().startsWith("ауд.");
    if (startsNewTitle) {
      segments.push(current);
      current = { title: line, details: [] };
      continue;
    }
    current.details.push(line);
  }
  segments.push(current);
  return segments;
}

function getEntryId(entry) {
  if (entry?._id === undefined || entry._id === null) return "";
  return `entry-${entry._id}`;
}

function getDisplayBlocksForEntry(entry) {
  const segments = splitEntrySegments(entry.raw);
  const blocks = [];

  segments.forEach((segment) => {
    const subgroupInfo = parseSubgroupLines(segment.details);
    let displayLines = [];

    if (state.subgroup === "all") {
      displayLines = [...subgroupInfo.plain];
      if (subgroupInfo.hasMarkers) {
        if (subgroupInfo.map[1].length) {
          displayLines.push(`Подгруппа 1: ${subgroupInfo.map[1].join("; ")}`);
        }
        if (subgroupInfo.map[2].length) {
          displayLines.push(`Подгруппа 2: ${subgroupInfo.map[2].join("; ")}`);
        }
      }
    } else {
      const subgroup = Number(state.subgroup);
      if (subgroupInfo.hasMarkers) {
        const subgroupLines = subgroupInfo.map[subgroup] || [];
        if (!subgroupLines.length) {
          return;
        }
        displayLines = [...subgroupInfo.plain, ...subgroupLines];
      } else {
        displayLines = [...subgroupInfo.plain];
      }
    }

    blocks.push({ title: segment.title, displayLines });
  });

  if (!blocks.length) return null;
  return { blocks };
}

function pickPrimaryBlock(entry) {
  const info = getDisplayBlocksForEntry(entry);
  if (!info || !info.blocks.length) return null;
  return info.blocks[0];
}

function createClassCard(entry, blocks) {
  const card = document.createElement("div");
  card.className = "class-card";
  const entryId = getEntryId(entry);
  if (entryId) {
    card.id = entryId;
    card.dataset.entryId = entryId;
  }

  const time = document.createElement("div");
  time.className = "class-time";
  time.textContent = entry.time;

  card.appendChild(time);

  blocks.forEach((block) => {
    const titleEl = document.createElement("div");
    titleEl.className = "class-title";
    titleEl.textContent = block.title;

    const linesWrap = document.createElement("div");
    linesWrap.className = "class-lines";
    block.displayLines.forEach((line) => {
      const span = document.createElement("span");
      span.textContent = line;
      linesWrap.appendChild(span);
    });

    card.appendChild(titleEl);
    card.appendChild(linesWrap);
  });

  const progress = document.createElement("div");
  progress.className = "class-progress-fill";
  const startMinutes = parseStartMinutes(entry.time);
  const endMinutes = parseEndMinutes(entry.time);
  card.dataset.progressStart = String(startMinutes);
  card.dataset.progressEnd = String(endMinutes);
  card.appendChild(progress);
  card.classList.add("has-progress");
  return card;
}

function parseSubgroupLines(details) {
  const info = { hasMarkers: false, map: { 1: [], 2: [] }, plain: [] };
  details.forEach((line) => {
    const match = line.match(/\s*-\s*([12])\s*$/);
    if (match) {
      info.hasMarkers = true;
      const subgroup = Number(match[1]);
      info.map[subgroup].push(line.replace(/\s*-\s*[12]\s*$/, ""));
    } else {
      info.plain.push(line);
    }
  });
  return info;
}

function entryMatchesSubgroup(entry, subgroup) {
  if (subgroup === "all") return true;
  const { details } = splitEntry(entry.raw);
  const info = parseSubgroupLines(details);
  if (!info.hasMarkers) return true;
  return (info.map[Number(subgroup)] || []).length > 0;
}

function getEntriesForDay(week, day) {
  return state.data.schedule
    .filter((entry) => entry.week === week && entry.day === day)
    .filter((entry) => entryMatchesSubgroup(entry, state.subgroup))
    .sort((a, b) => parseStartMinutes(a.time) - parseStartMinutes(b.time));
}

function pickDefaultDay(week) {
  const now = new Date();
  const dayIndex = now.getDay();
  const todayName = dayOrder[dayIndex - 1];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (todayName) {
    const todayEntries = getEntriesForDay(week, todayName);
    if (todayEntries.length) {
      const lastEnd = Math.max(...todayEntries.map((entry) => parseEndMinutes(entry.time)));
      if (nowMinutes <= lastEnd) {
        return todayName;
      }
    }
  }

  const startIndex = Math.max(dayIndex - 1, 0);
  for (let i = startIndex; i < dayOrder.length; i += 1) {
    const day = dayOrder[i];
    const entries = getEntriesForDay(week, day);
    if (entries.length) return day;
  }

  return dayOrder[0];
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  if (themeCycle) {
    const labels = { light: "Свет", dark: "Тьма", nord: "Норд" };
    themeCycle.textContent = `Тема: ${labels[theme] || theme}`;
  }
  localStorage.setItem(THEME_KEY, theme);
}

function getNextTheme(theme) {
  const order = ["light", "dark", "nord"];
  const index = order.indexOf(theme);
  if (index === -1) return order[0];
  return order[(index + 1) % order.length];
}

function renderDayChips() {
  dayChips.innerHTML = "";
  dayOrder.forEach((day) => {
    const chip = document.createElement("button");
    chip.className = "day-chip";
    chip.textContent = day;
    chip.dataset.day = day;
    chip.addEventListener("click", () => setDay(day));
    dayChips.appendChild(chip);
  });
}

function getSelfStudyDays() {
  return state.data?.selfStudyDays?.[state.week] ?? [];
}

function renderClasses() {
  if (!state.data) return;
  const entries = getEntriesForDay(state.week, state.day);
  const isSelfStudy = getSelfStudyDays().includes(state.day);

  if (entries.length) {
    const first = entries[0].time;
    const last = entries[entries.length - 1].time;
    daySummary.textContent = `${entries.length} пар(ы) • ${first}–${last.split("-")[1]}`;
  } else {
    daySummary.textContent = isSelfStudy ? "Самостоятельная работа" : "Нет занятий";
  }

  updateHeroDay();
  if (isSelfStudy) renderNextClass(entries);

  classesWrap.innerHTML = "";
  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = isSelfStudy ? "Самостоятельная работа студента" : "Сегодня можно выдохнуть — пар нет.";
    classesWrap.appendChild(empty);
    return;
  }

  entries.forEach((entry) => {
    const info = getDisplayBlocksForEntry(entry);
    if (!info) return;
    const card = createClassCard(entry, info.blocks);
    classesWrap.appendChild(card);
  });

  renderNextClass(entries);
  updateLiveProgress();
}

function updateHeroDay() {
  const today = new Date();
  const dayIndex = today.getDay();
  const todayName = dayOrder[dayIndex - 1];
  const isToday = todayName === state.day;

  todayLabel.textContent = todayName || "Сегодня";
  const formattedDate = today.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  });
  const formattedTime = today.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  todayDate.innerHTML = `<span>${formattedDate}</span><span>${formattedTime}</span>`;
  todayHint.textContent = isToday ? "Сегодня" : state.day;
}

function renderNextClass(entries) {
  if (!entries.length) {
    const isSelfStudy = getSelfStudyDays().includes(state.day);
    nextLabel.textContent = isSelfStudy ? "Выбранный день" : "Следующая пара";
    nextClassTitle.textContent = isSelfStudy ? "Самостоятельная работа" : "Пар нет";
    nextClassMeta.textContent = isSelfStudy ? "" : "Можно отдыхать.";
    return;
  }

  const now = new Date();
  const todayDay = dayOrder[now.getDay() - 1];
  const isToday = todayDay === state.day;

  const entriesWithMinutes = entries.map((entry) => ({
    ...entry,
    start: parseStartMinutes(entry.time),
  }));

  if (isToday) {
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const upcoming = entriesWithMinutes.find((entry) => entry.start > nowMinutes);
    if (upcoming) {
      const primary = pickPrimaryBlock(upcoming);
      const detailLine = primary?.displayLines[0] || "Без аудитории";
      nextLabel.textContent = "Следующая пара";
      nextClassTitle.textContent = primary?.title || "Без названия";
      nextClassMeta.textContent = `${upcoming.time} • ${detailLine}`;
      return;
    }

    nextLabel.textContent = "Пары на сегодня";
    nextClassTitle.textContent = "Все закончились";
    nextClassMeta.textContent = "Можно выдохнуть.";
    return;
  }

  const first = entriesWithMinutes[0];
  const primary = pickPrimaryBlock(first);
  const detailLine = primary?.displayLines[0] || "Без аудитории";
  nextLabel.textContent = "Первая пара";
  nextClassTitle.textContent = primary?.title || "Без названия";
  nextClassMeta.textContent = `${first.time} • ${detailLine}`;
}

function renderSession() {
  if (!state.session) return;
  const items = state.session.session_upcoming || [];
  sessionWrap.innerHTML = "";
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Все экзамены уже прошли.";
    sessionWrap.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "session-item";
    card.addEventListener("click", () => openExamModal(item));

    const title = document.createElement("div");
    title.className = "session-title";
    title.textContent = item.subject;

    const meta = document.createElement("div");
    meta.className = "session-meta";
    meta.textContent = `${item.date} • ${item.time} • ${item.type} • ${item.room} • ${item.teacher}`;

    card.appendChild(title);
    card.appendChild(meta);
    sessionWrap.appendChild(card);
  });
}

function normalizeSearch(text) {
  return text.toLowerCase().replace(/ё/g, "е");
}

function renderSearchResults(query) {
  if (!state.data) return;
  const trimmed = query.trim();
  if (!trimmed) {
    searchResults.innerHTML = "";
    return;
  }
  const needle = normalizeSearch(trimmed);
  const results = state.data.schedule
    .filter((entry) => entryMatchesSubgroup(entry, state.subgroup))
    .filter((entry) => {
      const { title, details } = splitEntry(entry.raw);
      const hay = normalizeSearch(
        [title, ...details, entry.time, entry.day, `Неделя ${entry.week}`].join(" ")
      );
      return hay.includes(needle);
    })
    .slice(0, 50);

  searchResults.innerHTML = "";
  if (!results.length) {
    const empty = document.createElement("div");
    empty.className = "search-empty";
    empty.textContent = "Ничего не найдено.";
    searchResults.appendChild(empty);
    return;
  }

  results.forEach((entry) => {
    const info = getDisplayBlocksForEntry(entry);
    if (!info) return;
    const item = document.createElement("div");
    item.className = "search-item";
    item.addEventListener("click", () => {
      setWeek(entry.week);
      setScheduleView("day");
      setDay(entry.day);
      requestAnimationFrame(() => {
        const targetId = getEntryId(entry);
        const target = targetId ? document.getElementById(targetId) : null;
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });

    const title = document.createElement("div");
    title.className = "search-title";
    const primary = info.blocks[0];
    title.textContent = primary?.title || "Без названия";

    const meta = document.createElement("div");
    meta.className = "search-meta";
    const detail = primary?.displayLines[0] || "Без аудитории";
    meta.textContent = `${entry.day} • ${entry.time} • ${entry.week} неделя • ${detail}`;

    item.appendChild(title);
    item.appendChild(meta);
    searchResults.appendChild(item);
  });
}

function getWeekDayOrder(weekEntries) {
  const orderMap = dayOrder.reduce((acc, day, index) => {
    acc[day] = index;
    return acc;
  }, {});
  const uniqueDays = [...new Set([...weekEntries.map((entry) => entry.day), ...getSelfStudyDays()])];
  return uniqueDays.sort((a, b) => {
    const aOrder = orderMap[a];
    const bOrder = orderMap[b];
    if (aOrder === undefined && bOrder === undefined) return a.localeCompare(b);
    if (aOrder === undefined) return 1;
    if (bOrder === undefined) return -1;
    return aOrder - bOrder;
  });
}

function renderWeek() {
  if (!state.data) return;
  const weekEntries = state.data.schedule
    .filter((entry) => entry.week === state.week)
    .filter((entry) => entryMatchesSubgroup(entry, state.subgroup))
    .sort((a, b) => parseStartMinutes(a.time) - parseStartMinutes(b.time));

  weekClasses.innerHTML = "";
  if (!weekEntries.length && !getSelfStudyDays().length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Нет пар на этой неделе.";
    weekClasses.appendChild(empty);
    return;
  }

  const orderedDays = getWeekDayOrder(weekEntries);
  orderedDays.forEach((day) => {
    const dayWrap = document.createElement("div");
    dayWrap.className = "week-day";

    const title = document.createElement("div");
    title.className = "week-day-title";
    title.textContent = day;
    dayWrap.appendChild(title);

    weekEntries
      .filter((entry) => entry.day === day)
      .forEach((entry) => {
        const info = getDisplayBlocksForEntry(entry);
        if (!info) return;
        const card = createClassCard(entry, info.blocks);
        dayWrap.appendChild(card);
      });

    if (getSelfStudyDays().includes(day)) {
      const note = document.createElement("div");
      note.className = "empty";
      note.textContent = "Самостоятельная работа студента";
      dayWrap.appendChild(note);
    }

    weekClasses.appendChild(dayWrap);
  });
  updateLiveProgress();
}

function updateLiveProgress() {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  document.querySelectorAll(".class-card[data-progress-start]").forEach((card) => {
    const start = Number(card.dataset.progressStart);
    const end = Number(card.dataset.progressEnd);
    const percent = getProgressPercent(start, end, nowMinutes);
    const fill = card.querySelector(".class-progress-fill");
    if (fill) {
      fill.style.width = `${percent}%`;
    }
    card.classList.toggle("is-live", nowMinutes >= start && nowMinutes <= end);
  });
}

function setScheduleView(view) {
  state.view = view;
  viewButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.view === view));
  const isWeek = view === "week";
  dayChips.classList.toggle("is-hidden", isWeek);
  classesPanel.classList.toggle("is-hidden", isWeek);
  weekPanel.classList.toggle("is-hidden", !isWeek);
  if (isWeek) {
    renderWeek();
  } else {
    renderClasses();
  }
}

function openExamModal(item) {
  examTitle.textContent = item.subject;
  examBody.innerHTML = "";

  const meta = document.createElement("div");
  meta.className = "modal-meta";
  meta.textContent = `${item.date} • ${item.time} • ${item.type} • ${item.room} • ${item.teacher}`;
  examBody.appendChild(meta);

  const defaults = {
    themes: ["Повторить ключевые темы", "Список вопросов из билетов"],
    materials: ["Конспект лекций", "Методичка", "Практика с задачами"],
    tips: ["Сделать план ответа", "Разделить подготовку на блоки"],
  };
  const material = examMaterials[item.subject] || defaults;

  const sections = [
    { title: "Темы", items: material.themes },
    { title: "Материалы", items: material.materials },
    { title: "Советы", items: material.tips },
  ];

  sections.forEach((section) => {
    const wrap = document.createElement("div");
    wrap.className = "modal-section";
    const title = document.createElement("div");
    title.className = "modal-section-title";
    title.textContent = section.title;
    const list = document.createElement("ul");
    list.className = "modal-list";
    section.items.forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      list.appendChild(li);
    });
    wrap.appendChild(title);
    wrap.appendChild(list);
    examBody.appendChild(wrap);
  });

  examModal.classList.remove("is-hidden");
}

function closeExamModal() {
  examModal.classList.add("is-hidden");
}

function setTodayDefaults() {
  todayHint.textContent = "";
  const entries = (state.data?.schedule || []).filter((entry) => entryMatchesSubgroup(entry, state.subgroup));
  const selection = ScheduleLogic.getDefaultSelection(entries);
  state.day = selection.day;
  setWeek(selection.week);
}

async function init() {
  if (window.Telegram?.WebApp) {
    window.Telegram.WebApp.ready();
    window.Telegram.WebApp.expand();
  }

  const pageQuery = window.location.search.replace(/^\?/, "");

  function withPageQuery(url) {
    if (!pageQuery) return url;
    return url.includes("?") ? `${url}&${pageQuery}` : `${url}?${pageQuery}`;
  }

  async function safeFetch(url, fallback) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      return fallback || null;
    }
  }

  state.data = await safeFetch(withPageQuery("data/schedule.json"), window.SCHEDULE_DATA);
  state.session = await safeFetch(withPageQuery("data/session_upcoming.json"), window.SESSION_DATA);

  if (state.data?.schedule) {
    state.data.schedule.forEach((entry, index) => {
      entry._id = index;
    });
  }

  if (!state.data) {
    classesWrap.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Не удалось загрузить расписание.";
    classesWrap.appendChild(empty);
    return;
  }

  if (state.data.meta?.group) {
    groupName.textContent = state.data.meta.group;
  }

  const storedTheme = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = storedTheme || (prefersDark ? "dark" : "light");
  setTheme(initialTheme);

  if (themeCycle) {
    themeCycle.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme || initialTheme;
      setTheme(getNextTheme(current));
    });
  }

  viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => setScheduleView(btn.dataset.view));
  });

  subgroupButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.subgroup = btn.dataset.subgroup;
      subgroupButtons.forEach((item) =>
        item.classList.toggle("active", item.dataset.subgroup === state.subgroup)
      );
      localStorage.setItem(SUBGROUP_KEY, state.subgroup);
      renderClasses();
      renderWeek();
      renderSearchResults(searchInput.value);
    });
  });

  weekButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.week === "session") {
        weekButtons.forEach((item) => item.classList.remove("active"));
        btn.classList.add("active");
        toggleView("session");
        return;
      }
      setWeek(Number(btn.dataset.week));
    });
  });

  renderDayChips();
  const storedSubgroup = localStorage.getItem(SUBGROUP_KEY) || "all";
  state.subgroup = storedSubgroup;
  subgroupButtons.forEach((btn) =>
    btn.classList.toggle("active", btn.dataset.subgroup === storedSubgroup)
  );

  setWeek(getAutoWeekNumber());
  setTodayDefaults();
  setDay(state.day);

  const storedView = localStorage.getItem(VIEW_KEY);
  if (storedView === "session") {
    weekButtons.forEach((btn) => {
      if (btn.dataset.week === "session") btn.classList.add("active");
      else btn.classList.remove("active");
    });
    toggleView("session");
  }
  renderSession();
  renderWeek();
  updateHeroDay();
  setInterval(updateHeroDay, 60 * 1000);
  setInterval(updateLiveProgress, 30 * 1000);

  if (searchInput) {
    searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
  }
  if (searchClear) {
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      searchResults.innerHTML = "";
      searchInput.focus();
    });
  }

  if (examClose) examClose.addEventListener("click", closeExamModal);
  if (examBackdrop) examBackdrop.addEventListener("click", closeExamModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeExamModal();
  });

  requestAnimationFrame(() => {
    document.body.classList.add("is-ready");
  });
}

init();
