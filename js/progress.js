// ==========================================================
// StudentHub — Progress Summary
// Location: js/progress.js
// ==========================================================

// Import shared storage functions and storage keys.
import { renderNavbar } from "./shared/navbar.js";
import { getAll } from "./shared/storage.js";
import { STORAGE_KEYS } from "./shared/constants.js";

// Keep DOM access guarded so a missing optional page element cannot stop
// the remaining dashboard sections from rendering.
function getElement(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const element = getElement(id);
  if (element) {
    element.textContent = String(value);
  }
}

// Read each collection through the shared storage API, which returns an
// empty array when a key is missing or its stored value is malformed.
function getProgressData() {
  return {
    tasks: getAll(STORAGE_KEYS.TASKS),
    courses: getAll(STORAGE_KEYS.COURSES),
    plannedSessions: getAll(STORAGE_KEYS.SESSIONS),
    focusRecords: getAll(STORAGE_KEYS.FOCUS)
  };
}

function getTaskDueDateDifference(value) {
  const parsedDate = parseLocalDate(value);
  if (!parsedDate) {
    return null;
  }

  const dueDate = new Date(
    parsedDate.getFullYear(),
    parsedDate.getMonth(),
    parsedDate.getDate()
  );
  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  return Math.round((dueDate.getTime() - today.getTime()) / 86400000);
}

function buildTaskNotifications(tasks) {
  const notifications = [];

  (Array.isArray(tasks) ? tasks : []).forEach(task => {
    if (!task || task.status === "completed") {
      return;
    }

    const difference = getTaskDueDateDifference(task.dueDate);
    if (difference === null) {
      return;
    }

    if (difference < 0) {
      notifications.push({
        title: "Overdue",
        message: `${task.title} is overdue.`,
        order: difference
      });
    } else if (difference === 0) {
      notifications.push({
        title: "Due today",
        message: `${task.title} is due today.`,
        order: 0
      });
    } else if (difference <= 3) {
      notifications.push({
        title: "Upcoming",
        message: `${task.title} is due in ${difference} ${
          difference === 1 ? "day" : "days"
        }.`,
        order: difference
      });
    }
  });

  return notifications.sort((first, second) => first.order - second.order);
}

function renderTaskNotifications(tasks) {
  const notifications = buildTaskNotifications(tasks);
  const notificationDot = getElement("notification-dot");
  const notificationList = getElement("notification-list");

  notificationDot.hidden = notifications.length === 0;
  notificationList.replaceChildren();

  if (notifications.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No upcoming or overdue tasks.";
    notificationList.append(message);
    return;
  }

  const fragment = document.createDocumentFragment();
  notifications.forEach(notification => {
    const item = document.createElement("div");
    const title = document.createElement("strong");
    const message = document.createElement("p");

    item.className = "tasks-notification-item";
    title.textContent = notification.title;
    message.textContent = notification.message;
    item.append(title, message);
    fragment.append(item);
  });

  notificationList.append(fragment);
}

function setNotificationPanel(open) {
  const notificationPanel = getElement("notification-panel");
  const notificationToggle = getElement("notification-btn");

  notificationPanel.hidden = !open;
  notificationToggle.setAttribute("aria-expanded", String(open));
}

// Match the timer's YYYY-MM-DD local-date field; UTC formatting could shift
// a session into a neighboring calendar day for users in some time zones.
function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
  const result = new Date(date);
  // Noon avoids crossing a daylight-saving boundary while changing dates.
  result.setHours(12, 0, 0, 0);
  result.setDate(result.getDate() + amount);
  return result;
}

function getMonday(date) {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  // Convert Sunday-based getDay() (0–6) to a Monday-based week offset.
  const mondayOffset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - mondayOffset);
  return result;
}

function getCompletedFocusRecords(focusRecords) {
  return (Array.isArray(focusRecords) ? focusRecords : []).filter(record => {
    // Settings and break records share this storage key but are not study
    // activity; completed focus durations are stored in minutes.
    if (!record || record.type !== "completed-focus") {
      return false;
    }
    return Number.isFinite(record.duration) && record.duration > 0;
  });
}

function getRecordDate(record) {
  // Prefer the timer's local calendar date. Fall back to completedAt only
  // when that field is missing or is not a real calendar date.
  if (typeof record.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(record.date)) {
    const [year, month, day] = record.date.split("-").map(Number);
    const localDate = new Date(year, month - 1, day);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return record.date;
    }
  }
  if (typeof record.completedAt === "string") {
    const date = new Date(record.completedAt);
    if (!Number.isNaN(date.getTime())) {
      return formatLocalDate(date);
    }
  }
  return null;
}

function getMinutes(record) {
  return Number.isFinite(record.duration) && record.duration > 0
    ? record.duration
    : 0;
}

// Records with an unknown status are excluded from both the total and the
// completed/pending counts so malformed data cannot skew the percentage.
function getTaskRecords(tasks) {
  return (Array.isArray(tasks) ? tasks : []).filter(task =>
    task &&
    (task.status === "completed" || task.status === "pending")
  );
}

function getCurrentStreak(focusRecords) {
  const activeDates = new Set(
    getCompletedFocusRecords(focusRecords)
      .map(getRecordDate)
      .filter(Boolean)
  );
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let cursor = new Date(today);

  // Yesterday can sustain an active streak, but older activity cannot.
  if (!activeDates.has(formatLocalDate(cursor))) {
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (activeDates.has(formatLocalDate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return { streak, activeDates, today };
}

function renderOverallTaskCompletion(tasks) {
  const safeTasks = getTaskRecords(tasks);
  const totalTasks = safeTasks.length;
  const completedTasks = safeTasks.filter(task =>
    task && task.status === "completed"
  ).length;
  const pendingTasks = safeTasks.filter(task =>
    task && task.status === "pending"
  ).length;
  const completionPercentage = totalTasks > 0
    ? Math.round((completedTasks / totalTasks) * 100)
    : 0;

  setText("overall-total-tasks", totalTasks);
  setText("overall-completed-tasks", completedTasks);
  setText("overall-pending-tasks", pendingTasks);
  setText("overall-completion-percent", `${completionPercentage}%`);
  setText("ring-percentage", `${completionPercentage}%`);

  const ring = getElement("completion-ring");
  if (ring) {
    // SVG dash offset reveals the fraction of the circumference represented
    // by completion; use the circle's radius rather than a fixed pixel value.
    const radius = Number(ring.getAttribute("r")) || 48;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - completionPercentage / 100);
    ring.style.strokeDasharray = String(circumference);
    ring.style.strokeDashoffset = String(offset);

    const ringContainer = ring.closest(".completion-ring");
    if (ringContainer) {
      ringContainer.setAttribute(
        "aria-label",
        `${completionPercentage}% of tasks completed`
      );
    }
  }
}

function renderStudyStreak(focusRecords) {
  const { streak, activeDates, today } = getCurrentStreak(focusRecords);

  setText("streak-days", streak);
  setText("streak-unit", streak === 1 ? "day" : "days");

  if (streak === 0) {
    setText("streak-detail", "Start your study streak today.");
  } else {
    const latest = activeDates.has(formatLocalDate(today)) ? "today" : "yesterday";
    setText(
      "streak-detail",
      `Active ${latest} and ${streak === 1 ? "1 day" : `${streak} days`} in a row.`
    );
  }

  const weekdayContainer = getElement("streak-weekdays");
  if (weekdayContainer) {
    // The indicators align to the current Monday-through-Sunday week.
    const monday = getMonday(today);
    const weekdays = [...weekdayContainer.querySelectorAll(".weekday")];
    weekdays.forEach((indicator, index) => {
      const date = addDays(monday, index);
      const isActive = activeDates.has(formatLocalDate(date));
      indicator.classList.toggle("is-active", isActive);
      indicator.setAttribute(
        "aria-label",
        `${date.toLocaleDateString(undefined, { weekday: "long" })}: ${
          isActive ? "study activity" : "no study activity"
        }`
      );
    });
  }
}

function formatMinutes(minutes) {
  const rounded = Math.round(minutes);
  return `${rounded} min`;
}

function renderWeeklyProductivity(focusRecords) {
  const completedRecords = getCompletedFocusRecords(focusRecords);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const monday = getMonday(today);
  const weekDates = Array.from({ length: 7 }, (_, index) =>
    addDays(monday, index)
  );
  const dailyMinutes = weekDates.map(date => {
    const dateKey = formatLocalDate(date);
    return completedRecords.reduce((total, record) => {
      return getRecordDate(record) === dateKey
        ? total + getMinutes(record)
        : total;
    }, 0);
  });
  const weeklyTotal = dailyMinutes.reduce((sum, minutes) => sum + minutes, 0);
  // A minimum denominator keeps the scale safe when every day is empty.
  const maxMinutes = Math.max(...dailyMinutes, 1);
  const chart = getElement("weekly-chart");

  setText("weekly-total", `${formatMinutes(weeklyTotal)} this week`);

  if (chart) {
    chart.replaceChildren();
    weekDates.forEach((date, index) => {
      const minutes = dailyMinutes[index];
      const day = document.createElement("div");
      const area = document.createElement("div");
      const bar = document.createElement("div");
      const label = document.createElement("span");
      const value = document.createElement("span");

      day.className = "chart-day";
      day.setAttribute("role", "listitem");
      area.className = "chart-bar-area";
      bar.className = "chart-bar";
      label.className = "chart-day-label";
      value.className = "chart-day-value";

      bar.style.height = minutes > 0
        // Scale each bar against this week's busiest day.
        ? `${Math.max(4, (minutes / maxMinutes) * 100)}%`
        : "0";
      label.textContent = date.toLocaleDateString(undefined, { weekday: "short" });
      value.textContent = `${Math.round(minutes)}m`;
      day.setAttribute(
        "aria-label",
        `${date.toLocaleDateString(undefined, { weekday: "long" })}: ${Math.round(minutes)} focused minutes`
      );

      area.appendChild(bar);
      day.append(area, value, label);
      chart.appendChild(day);
    });
  }

  return { dailyMinutes, weeklyTotal, weekDates };
}

function parseLocalDate(dateString) {
  if (typeof dateString !== "string") {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) {
    return null;
  }
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0,
    0
  );
  // Date constructors normalize impossible dates (for example, February 31),
  // so compare the formatted result to reject those instead of counting them.
  return !Number.isNaN(date.getTime()) &&
    formatLocalDate(date) === dateString
    ? date
    : null;
}

function renderStudySessions(focusRecords, plannedSessions) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const monday = getMonday(today);
  const mondayKey = formatLocalDate(monday);
  const sundayKey = formatLocalDate(addDays(monday, 6));

  const completedRecords = getCompletedFocusRecords(focusRecords).filter(record =>
    getRecordDate(record) >= mondayKey &&
    getRecordDate(record) <= sundayKey
  );
  // Planner entries are scheduled work, not completed focus sessions. Check
  // their required fields before including them in the separate planned count.
  const plannedThisWeek = (Array.isArray(plannedSessions) ? plannedSessions : []).filter(
    session => {
      const date = parseLocalDate(session?.date);
      const validSession = session &&
        typeof session.courseId === "string" &&
        session.courseId.trim() !== "" &&
        typeof session.topic === "string" &&
        session.topic.trim() !== "" &&
        typeof session.startTime === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(session.startTime) &&
        typeof session.endTime === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(session.endTime) &&
        session.endTime > session.startTime;
      return validSession &&
        date !== null &&
        formatLocalDate(date) >= mondayKey &&
        formatLocalDate(date) <= sundayKey;
    }
  );
  const totalFocusTime = completedRecords.reduce(
    (total, record) => total + getMinutes(record),
    0
  );
  const average = completedRecords.length > 0
    ? Math.round(totalFocusTime / completedRecords.length)
    : 0;

  setText("sessions-total-time", formatMinutes(totalFocusTime));
  setText("sessions-planned", plannedThisWeek.length);
  setText("sessions-average-duration", formatMinutes(average));
  setText("sessions-total", completedRecords.length);
}

function renderCourseProgress(courses, tasks) {
  // Ignore malformed course records; only tasks explicitly linked by courseId
  // contribute to that course's completion percentage.
  const safeCourses = (Array.isArray(courses) ? courses : []).filter(course =>
    course &&
    (typeof course.id === "string" || Number.isFinite(course.id)) &&
    String(course.id).trim() !== "" &&
    typeof course.name === "string" &&
    course.name.trim() !== ""
  );
  const safeTasks = getTaskRecords(tasks);
  const container = getElement("course-progress-container");
  const emptyState = getElement("course-progress-empty");

  if (container) {
    container.replaceChildren();
  }

  if (safeCourses.length === 0) {
    if (emptyState) {
      emptyState.hidden = false;
    }
    return;
  }

  if (emptyState) {
    emptyState.hidden = true;
  }

  if (!container) {
    return;
  }

  safeCourses.forEach(course => {
    if (!course) {
      return;
    }
    const courseTasks = safeTasks.filter(task =>
      task && task.courseId === course.id
    );
    const completedTasks = courseTasks.filter(task =>
      task.status === "completed"
    ).length;
    const percentage = courseTasks.length > 0
      ? Math.round((completedTasks / courseTasks.length) * 100)
      : 0;

    const item = document.createElement("div");
    const name = document.createElement("span");
    const percent = document.createElement("span");
    const track = document.createElement("div");
    const fill = document.createElement("span");

    item.className = "course-progress-item";
    name.className = "course-name";
    percent.className = "course-percent";
    track.className = "course-progress-track";
    fill.className = "course-progress-fill";

    name.textContent = course.name;
    percent.textContent = courseTasks.length > 0
      ? `${percentage}%`
      : "No tasks yet";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${name.textContent} course progress`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(percentage));
    fill.style.width = `${percentage}%`;

    track.appendChild(fill);
    item.append(name, percent, track);
    container.appendChild(item);
  });
}

function renderWeeklyInsight(focusRecords, weeklyData) {
  const completedFocus = getCompletedFocusRecords(focusRecords).filter(record =>
    weeklyData.weekDates.some(date =>
      formatLocalDate(date) === getRecordDate(record)
    )
  );
  let insight = "No activity recorded this week. Add tasks or complete a focus session to begin.";

  // Task records have no completion timestamp, so avoid presenting their
  // lifetime completion count as a weekly statistic.
  if (weeklyData.weeklyTotal > 0) {
    const mostMinutes = Math.max(...weeklyData.dailyMinutes);
    const productiveIndex = weeklyData.dailyMinutes.indexOf(mostMinutes);
    const productiveDay = weeklyData.weekDates[productiveIndex]
      .toLocaleDateString(undefined, { weekday: "long" });
    insight = `You completed ${completedFocus.length} focus ${
      completedFocus.length === 1 ? "session" : "sessions"
    } this week, totaling ${formatMinutes(weeklyData.weeklyTotal)}. ${
      productiveDay
    } was your most productive day with ${formatMinutes(mostMinutes)}.`;
  }

  setText("insight-text", insight);
}

function initializeHeaderActions(tasks) {
  const themeToggle = getElement("theme-toggle");
  const themeIcon = getElement("theme-icon");
  const notificationButton = getElement("notification-btn");
  const notificationPanel = getElement("notification-panel");
  const notificationClose = getElement("notification-close");

  renderTaskNotifications(tasks);

  themeToggle.addEventListener("click", () => {
    document.documentElement.classList.toggle("dark");
    const isDark = document.documentElement.classList.contains("dark");
    themeIcon.textContent = isDark ? "☀" : "☾";
  });

  notificationButton.addEventListener("click", () => {
    setNotificationPanel(notificationPanel.hidden);
  });

  notificationClose.addEventListener("click", () => {
    setNotificationPanel(false);
  });

  document.addEventListener("click", event => {
    if (
      !notificationPanel.hidden &&
      !event.target.closest(".tasks-notification-wrap")
    ) {
      setNotificationPanel(false);
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !notificationPanel.hidden) {
      setNotificationPanel(false);
    }
  });
}

function initializeProgressPage() {
  renderNavbar();
  const data = getProgressData();
  initializeHeaderActions(data.tasks);
  const completedFocus = getCompletedFocusRecords(data.focusRecords);

  // Render each existing section from the same storage snapshot so their
  // totals stay consistent during this page load.
  renderOverallTaskCompletion(data.tasks);
  renderStudyStreak(completedFocus);
  const weeklyData = renderWeeklyProductivity(completedFocus);
  renderStudySessions(completedFocus, data.plannedSessions);
  renderCourseProgress(data.courses, data.tasks);

  renderWeeklyInsight(completedFocus, weeklyData);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeProgressPage);
} else {
  initializeProgressPage();
}