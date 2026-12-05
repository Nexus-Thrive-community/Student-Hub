/* ==========================================================================
   StudentHub - dashboard.js
   Owner: Mesay
   Purpose: Reads tasks, courses and planned sessions and shows them.
            Read-only (FR-DASH-06): only getAll is imported.

   Decisions:
   - Deadlines: pending tasks only, nearest first, up to 5. Overdue tasks
     are included and labelled.
   - Sessions: today only. A missing (deleted) course shows no course name.
   - Every area has its own empty message. Focus data is not shown.
   - Dates are YYYY-MM-DD, as checked by the shared validation.
   ========================================================================== */

import { renderNavbar } from "./shared/navbar.js";
import { getAll } from "./shared/storage.js";
import { STORAGE_KEYS } from "./shared/constants.js";

const MAX_DEADLINES = 5;
const USER_NAME = "Alex"; // same placeholder user as the navbar
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// ---- Small helpers --------------------------------------------------------

// Builds an element. textContent keeps user-typed text safe.
function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function showContent(id, ...elements) {
  document.getElementById(id).replaceChildren(...elements);
}

function emptyMessage(text) {
  const box = createElement("div", "empty-state");
  box.append(createElement("p", "", text));
  return box;
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Today's date from the user's own clock, for example 2026-11-16
function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function findCourseName(courses, courseId) {
  const course = courses.find((item) => item.id === courseId);
  return course ? course.name || "" : "";
}

// ---- Data -----------------------------------------------------------------

function countByStatus(tasks, status) {
  return tasks.filter((task) => task.status === status).length;
}

function getUpcoming(tasks) {
  return tasks
    .filter((task) => task.status === "pending")
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
}

function getTodaysSessions(sessions, today) {
  return sessions
    .filter((session) => session.date === today)
    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
}

// ---- Render: greeting -----------------------------------------------------

function renderHero(tasks) {
  const now = new Date();
  const hour = now.getHours();
  let greeting = "Good evening";
  if (hour < 12) {
    greeting = "Good morning";
  } else if (hour < 18) {
    greeting = "Good afternoon";
  }

  const pending = countByStatus(tasks, "pending");
  const summary =
    pending > 0
      ? `You have ${plural(pending, "pending task")}. Here's what needs your attention.`
      : "You have no pending tasks right now.";

  document.getElementById("hero-date").textContent = now.toLocaleDateString(
    "en-US",
    { weekday: "long", month: "long", day: "numeric" },
  );
  document.getElementById("hero-greeting").textContent =
    `${greeting}, ${USER_NAME}!`;
  document.getElementById("hero-summary").textContent = summary;
}

// ---- Render: stat cards ---------------------------------------------------

function statCard(label, value, note, colorToken) {
  const card = createElement("article", "card stat-card");
  const mark = createElement("span", "stat-mark");
  mark.style.setProperty("--accent", `var(${colorToken})`);
  mark.setAttribute("aria-hidden", "true");

  const body = createElement("div", "stat-body");
  body.append(
    createElement("p", "stat-label", label),
    createElement("p", "stat-number", String(value)),
    createElement("p", "stat-note", note),
  );

  card.append(mark, body);
  return card;
}

// FR-DASH-01
function renderTaskCounts(tasks) {
  if (tasks.length === 0) {
    showContent(
      "task-counts-content",
      emptyMessage("No tasks yet. Add your first task."),
    );
    return;
  }

  showContent(
    "task-counts-content",
    statCard("Total tasks", tasks.length, "All assignments", "--primary"),
    statCard(
      "Completed",
      countByStatus(tasks, "completed"),
      "Well done",
      "--teal",
    ),
    statCard(
      "Pending",
      countByStatus(tasks, "pending"),
      "Still to do",
      "--course-color-3",
    ),
  );
}

// FR-DASH-04
function renderCourseCount(courses) {
  const content =
    courses.length === 0
      ? emptyMessage("No courses yet.")
      : statCard(
          "Total courses",
          courses.length,
          "Saved courses",
          "--course-color-5",
        );
  showContent("course-count-content", content);
}

// ---- Render: upcoming deadlines (FR-DASH-02) ------------------------------

function dateBadge(dueDate) {
  const [, month, day] = String(dueDate).split("-").map(Number);
  const badge = createElement("time", "date-badge");
  badge.dateTime = String(dueDate);
  badge.append(
    createElement("span", "date-day", day ? String(day) : "?"),
    createElement("span", "date-month", MONTHS[month - 1] || ""),
  );
  return badge;
}

function deadlineItem(task, courses, today) {
  const item = createElement("li", "item");

  const body = createElement("div", "item-body");
  body.append(createElement("p", "item-title", task.title || "Untitled task"));
  const courseName = findCourseName(courses, task.courseId);
  if (courseName) {
    body.append(createElement("p", "item-meta", courseName));
  }

  const pills = createElement("div", "pills");
  if (task.dueDate < today) {
    pills.append(createElement("span", "pill overdue", "Overdue"));
  }
  if (task.priority) {
    pills.append(
      createElement("span", `pill priority-${task.priority}`, task.priority),
    );
  }

  item.append(dateBadge(task.dueDate), body, pills);
  return item;
}

function renderDeadlines(tasks, courses, today) {
  const upcoming = getUpcoming(tasks).slice(0, MAX_DEADLINES);

  if (upcoming.length === 0) {
    showContent("deadlines-content", emptyMessage("No upcoming deadlines."));
    return;
  }

  const list = createElement("ul", "item-list");
  list.append(...upcoming.map((task) => deadlineItem(task, courses, today)));
  showContent("deadlines-content", list);
}

// ---- Render: completion ring ----------------------------------------------

function renderCompletion(tasks) {
  if (tasks.length === 0) {
    showContent(
      "completion-content",
      emptyMessage("Add a task to see your completion rate."),
    );
    return;
  }

  const completed = countByStatus(tasks, "completed");
  const percent = Math.round((completed / tasks.length) * 100);

  const ring = createElement("div", "ring");
  ring.style.setProperty("--progress", percent);
  const center = createElement("div", "ring-center");
  center.append(
    createElement("p", "ring-value", `${percent}%`),
    createElement("p", "ring-label", "completed"),
  );
  ring.append(center);

  const summary = createElement(
    "p",
    "ring-summary",
    `${completed} of ${plural(tasks.length, "task")} done`,
  );
  showContent("completion-content", ring, summary);
}

// ---- Render: today's sessions (FR-DASH-03) --------------------------------

function sessionItem(session, courses) {
  const item = createElement("li", "item");

  const time = createElement("p", "session-time", session.startTime || "");
  time.append(createElement("span", "", session.endTime || ""));

  const body = createElement("div", "item-body");
  body.append(
    createElement("p", "item-title", session.topic || "Study session"),
  );
  const courseName = findCourseName(courses, session.courseId);
  if (courseName) {
    body.append(createElement("p", "item-meta", courseName));
  }

  item.append(time, body);
  return item;
}

function renderSessions(sessions, courses, today) {
  const todays = getTodaysSessions(sessions, today);
  document.getElementById("sessions-subtitle").textContent =
    `${plural(todays.length, "session")} planned for today`;

  if (todays.length === 0) {
    showContent("sessions-content", emptyMessage("Nothing planned for today."));
    return;
  }

  const list = createElement("ul", "item-list");
  list.append(...todays.map((session) => sessionItem(session, courses)));
  showContent("sessions-content", list);
}

// ---- Render: notifications ------------------------------------------------
// Reminders built from saved data while the page is open. Nothing is stored.

function getReminders(tasks, sessions, today) {
  const dueTasks = getUpcoming(tasks)
    .filter((task) => task.dueDate <= today)
    .map((task) => ({
      title: task.title || "Untitled task",
      note: task.dueDate < today ? "Task is overdue" : "Task is due today",
    }));
  const todays = getTodaysSessions(sessions, today).map((session) => ({
    title: session.topic || "Study session",
    note: `Study session today at ${session.startTime || ""}`,
  }));
  return [...dueTasks, ...todays];
}

function reminderItem(reminder) {
  const item = createElement("li", "item");
  const body = createElement("div", "item-body");
  body.append(
    createElement("p", "item-title", reminder.title),
    createElement("p", "item-meta", reminder.note),
  );
  item.append(body);
  return item;
}

function renderNotifications(tasks, sessions, today) {
  const reminders = getReminders(tasks, sessions, today);
  document.getElementById("notification-dot").hidden = reminders.length === 0;
  document
    .getElementById("notification-toggle")
    .setAttribute("aria-label", `Notifications (${reminders.length})`);

  if (reminders.length === 0) {
    showContent("notification-content", emptyMessage("You're all caught up."));
    return;
  }

  const list = createElement("ul", "item-list");
  list.append(...reminders.map(reminderItem));
  showContent("notification-content", list);
}

// ---- Top bar buttons ------------------------------------------------------

// The theme is not saved: the Dashboard is read-only (FR-DASH-06).
function setupThemeToggle() {
  const button = document.getElementById("theme-toggle");
  button.addEventListener("click", () => {
    const isDark = document.documentElement.classList.toggle("dark");
    button.setAttribute("aria-pressed", String(isDark));
  });
}

function setupNotificationToggle() {
  const button = document.getElementById("notification-toggle");
  const panel = document.getElementById("notification-panel");

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
  }

  button.addEventListener("click", () => setOpen(panel.hidden));

  // A click outside the panel or the Escape key closes it
  document.addEventListener("click", (event) => {
    if (!panel.contains(event.target) && !button.contains(event.target)) {
      setOpen(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      button.focus();
    }
  });
}

// ---- Start ----------------------------------------------------------------

function renderDashboard() {
  const tasks = getAll(STORAGE_KEYS.TASKS);
  const courses = getAll(STORAGE_KEYS.COURSES);
  const sessions = getAll(STORAGE_KEYS.SESSIONS);
  const today = getTodayString();

  renderHero(tasks);
  renderTaskCounts(tasks);
  renderCourseCount(courses);
  renderDeadlines(tasks, courses, today);
  renderCompletion(tasks);
  renderSessions(sessions, courses, today);
  renderNotifications(tasks, sessions, today);
}

renderNavbar();
renderDashboard();
setupThemeToggle();
setupNotificationToggle();

// Refresh the numbers when the page is restored with the browser Back button
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    renderDashboard();
  }
});
