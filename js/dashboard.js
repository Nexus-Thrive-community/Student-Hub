console.log("StudentHub JavaScript is connected!");

/**
 * StudentHub - Dashboard Controller (Read-Only)
 * Implements FR-DASH-01 through FR-DASH-06 and mobile sidebar toggle behavior.
 */

const FALLBACK_KEYS = Object.freeze({
  TASKS: "studenthub_tasks",
  COURSES: "studenthub_courses",
  SESSIONS: "studenthub_sessions",
  FOCUS: "studenthub_focus",
});

const MOBILE_DRAWER_MAX_WIDTH = 600;

/**
 * Attempts to load shared constants and storage helpers if available.
 * Falls back to safe read-only localStorage reads so the dashboard never crashes.
 */
async function loadDataSource() {
  try {
    const [constantsMod, storageMod] = await Promise.all([
      import("./shared/constants.js"),
      import("./shared/storage.js"),
    ]);

    const keys = constantsMod?.STORAGE_KEYS || FALLBACK_KEYS;
    const getAll = storageMod?.getAll;

    if (typeof getAll === "function") {
      return {
        tasks: safeArray(getAll(keys.TASKS)),
        courses: safeArray(getAll(keys.COURSES)),
        sessions: safeArray(getAll(keys.SESSIONS)),
        focusSessions: safeArray(getAll(keys.FOCUS)),
      };
    }
  } catch {
    // Shared modules may not exist yet during early page development; use safe fallback.
  }

  return {
    tasks: readLocalStorageArray(FALLBACK_KEYS.TASKS),
    courses: readLocalStorageArray(FALLBACK_KEYS.COURSES),
    sessions: readLocalStorageArray(FALLBACK_KEYS.SESSIONS),
    focusSessions: readLocalStorageArray(FALLBACK_KEYS.FOCUS),
  };
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function readLocalStorageArray(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTodayBannerDate() {
  const now = new Date();
  return now
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    .toUpperCase();
}

function parseDateValue(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const normalized = dateStr.includes("T") ? dateStr : `${dateStr}T23:59:59`;
  const timestamp = Date.parse(normalized);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatMonthShort(dateStr) {
  const ts = parseDateValue(dateStr);
  if (ts === null) return "---";
  return new Date(ts)
    .toLocaleDateString("en-US", { month: "short" })
    .toUpperCase();
}

function formatDayNumber(dateStr) {
  const ts = parseDateValue(dateStr);
  if (ts === null) return "--";
  return String(new Date(ts).getDate()).padStart(2, "0");
}

function formatTime12Hour(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return "";
  const parts = timeStr.split(":");
  if (parts.length < 2) return timeStr;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;

  const period = hours >= 12 ? "PM" : "AM";
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelveHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

function computeDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return null;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? `${diff} min` : null;
}

function buildCourseLookup(courses) {
  const map = new Map();
  courses.forEach((course) => {
    if (course && course.id !== undefined && course.id !== null) {
      const label = course.name
        ? course.code
          ? `${course.name} (${course.code})`
          : course.name
        : "General Course";
      map.set(String(course.id), label);
    }
  });
  return map;
}

function updateWelcomeDate() {
  const dateEl = document.querySelector(".welcome-text .date");
  if (!dateEl) return;
  const todayIso = getTodayIsoDate();
  dateEl.setAttribute("datetime", todayIso);
  dateEl.textContent = formatTodayBannerDate();
}

function renderStats(tasks, courses) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(
    (t) => String(t?.status).toLowerCase() === "completed",
  ).length;
  const pendingTasks = Math.max(0, totalTasks - completedTasks);
  const totalCourses = courses.length;
  const completionPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const statCards = document.querySelectorAll(".stat-section .stat-card");
  if (statCards[0]) {
    setText(statCards[0].querySelector(".stat-number"), String(totalTasks));
    setText(
      statCards[0].querySelector(".stat-description"),
      totalTasks === 0 ? "No tasks yet" : "All assignments",
    );
  }
  if (statCards[1]) {
    setText(statCards[1].querySelector(".stat-number"), String(completedTasks));
    setText(
      statCards[1].querySelector(".stat-description"),
      `${completionPercent}% completion rate`,
    );
  }
  if (statCards[2]) {
    setText(statCards[2].querySelector(".stat-number"), String(pendingTasks));
    setText(
      statCards[2].querySelector(".stat-description"),
      pendingTasks === 0 ? "All caught up" : "Keep the momentum",
    );
  }
  if (statCards[3]) {
    setText(statCards[3].querySelector(".stat-number"), String(totalCourses));
    setText(
      statCards[3].querySelector(".stat-description"),
      totalCourses === 0 ? "No courses added" : "This semester",
    );
  }

  renderCompletionCard(completedTasks, pendingTasks, completionPercent);
}

function renderCompletionCard(completedCount, remainingCount, percent) {
  const completionSection = document.querySelector(".completion");
  if (!completionSection) return;

  const circleEl = completionSection.querySelector(".progress-circle");
  if (circleEl) {
    circleEl.style.background = `conic-gradient(var(--color-primary) 0% ${percent}%, #ebedf5 ${percent}% 100%)`;
    circleEl.setAttribute("aria-label", `${percent}% completed`);
  }

  setText(completionSection.querySelector(".progress-value"), `${percent}%`);

  const completedStrong = completionSection.querySelector(
    ".completed-count strong",
  );
  const remainingStrong = completionSection.querySelector(
    ".remaining-count strong",
  );
  setText(completedStrong, String(completedCount));
  setText(remainingStrong, String(remainingCount));

  const weeklyNote = completionSection.querySelector(".weekly p");
  if (weeklyNote) {
    if (completedCount + remainingCount === 0) {
      weeklyNote.textContent =
        "No tasks recorded yet. Add tasks to track progress.";
    } else if (remainingCount === 0) {
      weeklyNote.textContent = "Great job! All current tasks are completed.";
    } else {
      weeklyNote.textContent = `Complete ${remainingCount} more ${
        remainingCount === 1 ? "task" : "tasks"
      } to finish current items.`;
    }
  }
}

function renderUpcomingDeadlines(tasks, courseLookup) {
  const deadlinesSection = document.querySelector(".deadlines");
  if (!deadlinesSection) return;

  // Remove existing placeholder deadline items while keeping .section-header
  deadlinesSection
    .querySelectorAll(".deadline-cards, .empty-dashboard-state")
    .forEach((node) => node.remove());

  const upcoming = tasks
    .filter((task) => String(task?.status).toLowerCase() !== "completed")
    .map((task) => ({
      ...task,
      dueTs: parseDateValue(task?.dueDate),
    }))
    .filter((task) => task.dueTs !== null)
    .sort((a, b) => a.dueTs - b.dueTs)
    .slice(0, 4);

  if (upcoming.length === 0) {
    deadlinesSection.appendChild(
      createEmptyState(
        "No upcoming deadlines right now. Add tasks in Task Manager.",
      ),
    );
    return;
  }

  upcoming.forEach((task) => {
    const article = document.createElement("article");
    article.className = "deadline-cards";

    const timeEl = document.createElement("time");
    timeEl.className = "date";
    if (task.dueDate) {
      timeEl.setAttribute("datetime", String(task.dueDate));
    }

    const dayStrong = document.createElement("strong");
    dayStrong.textContent = formatDayNumber(task.dueDate);

    const monthSpan = document.createElement("span");
    monthSpan.textContent = formatMonthShort(task.dueDate);

    timeEl.append(dayStrong, monthSpan);

    const infoDiv = document.createElement("div");
    infoDiv.className = "deadline-info";

    const titleH3 = document.createElement("h3");
    titleH3.className = "deadline-title";
    titleH3.textContent = task.title || "Untitled task";

    const courseP = document.createElement("p");
    courseP.className = "deadline-course";
    const resolvedCourse =
      courseLookup.get(String(task.courseId)) || task.courseName || "General";
    courseP.textContent = resolvedCourse;

    infoDiv.append(titleH3, courseP);

    const priorityValue = String(task.priority || "medium").toLowerCase();
    const prioritySpan = document.createElement("span");
    prioritySpan.className =
      priorityValue === "high"
        ? "priority priority-high"
        : "priority priority-medium";
    prioritySpan.textContent =
      priorityValue.charAt(0).toUpperCase() + priorityValue.slice(1);

    article.append(timeEl, infoDiv, prioritySpan);
    deadlinesSection.appendChild(article);
  });
}

function renderTodaySchedule(sessions, courseLookup) {
  const todaySection = document.querySelector(".today");
  if (!todaySection) return;

  todaySection
    .querySelectorAll(".schedule-item, .empty-dashboard-state")
    .forEach((node) => node.remove());

  const subtitle = todaySection.querySelector(".section-header p");
  const todayIso = getTodayIsoDate();

  const todaysSessions = sessions
    .filter((session) => session && String(session.date) === todayIso)
    .sort((a, b) =>
      String(a.startTime || "").localeCompare(String(b.startTime || "")),
    );

  if (subtitle) {
    subtitle.textContent =
      todaysSessions.length === 0
        ? "No sessions planned for today"
        : `${todaysSessions.length} focused ${
            todaysSessions.length === 1 ? "session" : "sessions"
          } planned`;
  }

  if (todaysSessions.length === 0) {
    todaySection.appendChild(
      createEmptyState(
        "No study sessions scheduled for today. Plan one in Study Planner.",
      ),
    );
    return;
  }

  todaysSessions.forEach((session) => {
    const item = document.createElement("article");
    item.className = "schedule-item";

    const timeEl = document.createElement("time");
    timeEl.className = "schedule-time";
    if (session.startTime) {
      timeEl.setAttribute("datetime", `${todayIso}T${session.startTime}`);
    }
    timeEl.textContent = formatTime12Hour(session.startTime) || "Scheduled";

    const detailsDiv = document.createElement("div");
    detailsDiv.className = "schedule-details";

    const topicH3 = document.createElement("h3");
    topicH3.textContent = session.topic || "Study session";

    const courseP = document.createElement("p");
    courseP.textContent =
      courseLookup.get(String(session.courseId)) ||
      session.courseName ||
      "General";

    detailsDiv.append(topicH3, courseP);

    const durationSpan = document.createElement("span");
    durationSpan.className = "schedule-duration";
    const durationText = computeDurationMinutes(
      session.startTime,
      session.endTime,
    );
    if (durationText) {
      durationSpan.textContent = durationText;
    }

    item.append(timeEl, detailsDiv);
    if (durationText) {
      item.appendChild(durationSpan);
    }

    todaySection.appendChild(item);
  });
}

function createEmptyState(message) {
  const box = document.createElement("p");
  box.className = "empty-dashboard-state";
  box.textContent = message;
  box.style.color = "var(--color-text-secondary)";
  box.style.fontSize = "0.85rem";
  box.style.padding = "0.75rem 0";
  return box;
}

function setText(element, text) {
  if (element) {
    element.textContent = text;
  }
}

/**
 * Sets up mobile sidebar drawer toggle, aria-expanded state,
 * link-click closing, and Escape key handling.
 */

function initMobileNavigation() {
  const sidebar = document.querySelector(".sidebar");
  const toggleBtn = document.querySelector(".topbar .sidebar-toggle");
  const navLinks = document.querySelectorAll(
    "#sidebar-nav a, .sidebar-footer a",
  );

  if (!sidebar || !toggleBtn) return;

  // Create dark overlay
  const overlay = document.createElement("div");
  overlay.className = "sidebar-overlay";
  document.body.appendChild(overlay);

  // Create close button
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "sidebar-close";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close navigation menu");
  sidebar.prepend(closeBtn);

  function setDrawerOpen(isOpen) {
    sidebar.classList.toggle("menu-open", isOpen);
    overlay.classList.toggle("active", isOpen);

    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    toggleBtn.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu",
    );
  }

  setDrawerOpen(false);

  toggleBtn.addEventListener("click", () => {
    setDrawerOpen(!sidebar.classList.contains("menu-open"));
  });

  closeBtn.addEventListener("click", () => setDrawerOpen(false));
  overlay.addEventListener("click", () => setDrawerOpen(false));

  navLinks.forEach((link) => {
    link.addEventListener("click", () => setDrawerOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setDrawerOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > MOBILE_DRAWER_MAX_WIDTH) {
      setDrawerOpen(false);
    }
  });
}

async function initDashboard() {
  initMobileNavigation();
  updateWelcomeDate();

  const { tasks, courses, sessions } = await loadDataSource();
  const courseLookup = buildCourseLookup(courses);

  renderStats(tasks, courses);
  renderUpcomingDeadlines(tasks, courseLookup);
  renderTodaySchedule(sessions, courseLookup);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDashboard);
} else {
  initDashboard();
}
