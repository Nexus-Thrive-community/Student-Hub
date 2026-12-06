/* ==========================================================================
   StudentHub - tasks.js
   Owner: Bethlehem (Task Manager Developer)
   Purpose: CRUD, validation, filtering, search, sorting, theme toggle, and
            deadline notifications for Tasks (FR-TASK-01 to FR-TASK-07).
   Rules:   - Use storage.js and constants.js only (never localStorage directly).
            - Keep exact task schema: id, title, dueDate, priority, status,
              courseId, createdAt.
            - No console.log, no innerHTML for user/course data.
   ========================================================================== */

import { renderNavbar } from "./shared/navbar.js";
import { getAll, add, update, remove } from "./shared/storage.js";
import { STORAGE_KEYS, PRIORITIES, TASK_STATUSES } from "./shared/constants.js";
import { validateTask } from "./shared/validators.js";

// [Q37] Default task ordering: nearest due date first, then earlier creation time.
const DEFAULT_SORT = "soonest";
const FEEDBACK_DURATION_MS = 3500;

const PRIORITY_RANK = Object.freeze({
  high: 3,
  medium: 2,
  low: 1
});

const COURSE_COLORS = [
  "var(--course-color-1)",
  "var(--course-color-2)",
  "var(--course-color-3)",
  "var(--course-color-4)",
  "var(--course-color-5)",
  "var(--course-color-6)"
];

const MOON_ICON = [
  { tag: "path", attrs: { d: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" } }
];

const SUN_ICON = [
  { tag: "circle", attrs: { cx: "12", cy: "12", r: "4" } },
  { tag: "path", attrs: { d: "M12 2v2" } },
  { tag: "path", attrs: { d: "M12 20v2" } },
  { tag: "path", attrs: { d: "m4.93 4.93 1.41 1.41" } },
  { tag: "path", attrs: { d: "m17.66 17.66 1.41 1.41" } },
  { tag: "path", attrs: { d: "M2 12h2" } },
  { tag: "path", attrs: { d: "M20 12h2" } },
  { tag: "path", attrs: { d: "m6.34 17.66-1.41 1.41" } },
  { tag: "path", attrs: { d: "m19.07 4.93-1.41 1.41" } }
];

const state = {
  editingId: null,
  isSubmitting: false,
  statusFilter: "all",
  priorityFilter: "all",
  searchQuery: "",
  sortBy: DEFAULT_SORT,
  viewMode: "cards",
  lastTrigger: null,
  feedbackTimer: null
};

const elements = {
  themeToggleBtn: document.getElementById("theme-toggle"),
  notificationToggleBtn: document.getElementById("notification-toggle"),
  notificationDot: document.getElementById("notification-dot"),
  notificationPanel: document.getElementById("notification-panel"),
  notificationCloseBtn: document.getElementById("notification-close"),
  notificationList: document.getElementById("notification-list"),
  feedbackBanner: document.getElementById("task-feedback"),
  openModalBtn: document.getElementById("open-task-modal"),
  emptyAddBtn: document.getElementById("empty-add-task"),
  modal: document.getElementById("task-modal"),
  modalTitle: document.getElementById("task-modal-title"),
  modalSubtitle: document.getElementById("task-modal-subtitle"),
  form: document.getElementById("task-form"),
  submitBtn: document.getElementById("task-submit"),
  cancelBtn: document.getElementById("task-cancel"),
  courseHint: document.getElementById("course-hint"),
  filterStatus: document.getElementById("filter-status"),
  filterPriority: document.getElementById("filter-priority"),
  sortTasks: document.getElementById("sort-tasks"),
  searchInput: document.getElementById("task-search"),
  viewListBtn: document.getElementById("view-list"),
  viewCardsBtn: document.getElementById("view-cards"),
  visibleCount: document.getElementById("task-visible-count"),
  taskList: document.getElementById("task-list"),
  emptyBox: document.getElementById("task-empty"),
  emptyTitle: document.getElementById("task-empty-title"),
  emptyMessage: document.getElementById("task-empty-message"),
  statTotal: document.getElementById("stat-total"),
  statCompleted: document.getElementById("stat-completed"),
  statPending: document.getElementById("stat-pending"),
  statPercent: document.getElementById("stat-percent"),
  statProgressTrack: document.getElementById("stat-progress-track"),
  statProgressBar: document.getElementById("stat-progress-bar")
};

function formatLabel(value) {
  if (typeof value !== "string" || value.length === 0) {
    return "";
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function createSvgIcon(paths) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  paths.forEach(({ tag, attrs }) => {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([key, val]) => node.setAttribute(key, val));
    svg.append(node);
  });

  return svg;
}

function showFeedback(message, isError = false) {
  if (state.feedbackTimer) {
    window.clearTimeout(state.feedbackTimer);
  }

  elements.feedbackBanner.textContent = message;
  elements.feedbackBanner.classList.toggle("is-error", isError);
  elements.feedbackBanner.hidden = false;

  state.feedbackTimer = window.setTimeout(() => {
    elements.feedbackBanner.hidden = true;
    elements.feedbackBanner.textContent = "";
    state.feedbackTimer = null;
  }, FEEDBACK_DURATION_MS);
}

// ---- Theme toggle (uses .dark class from variables.css) -------------------

function syncThemeUI() {
  const isDark = document.documentElement.classList.contains("dark");
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  elements.themeToggleBtn.replaceChildren(
    createSvgIcon(isDark ? SUN_ICON : MOON_ICON)
  );
  elements.themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  elements.themeToggleBtn.setAttribute("aria-label", label);
  elements.themeToggleBtn.title = label;
}

function toggleTheme() {
  document.documentElement.classList.toggle("dark");
  syncThemeUI();
}

// ---- Deadline notifications (derived from STORAGE_KEYS.TASKS) ------------

function getDayDifference(dateString) {
  if (!dateString) return null;

  const parts = dateString.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return null;
  }

  const [year, month, day] = parts;
  const due = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
}

function buildNotifications(allTasks) {
  const items = [];

  allTasks.forEach((task) => {
    if (task.status === "completed") return;

    const diffDays = getDayDifference(task.dueDate);
    if (diffDays === null) return;

    if (diffDays < 0) {
      const daysAgo = Math.abs(diffDays);
      items.push({
        kind: "overdue",
        badge: "Overdue",
        message: `${task.title} was due ${daysAgo} ${daysAgo === 1 ? "day" : "days"} ago.`,
        order: diffDays
      });
    } else if (diffDays === 0) {
      items.push({
        kind: "today",
        badge: "Due today",
        message: `${task.title} is due today.`,
        order: 0
      });
    } else if (diffDays <= 3) {
      items.push({
        kind: "upcoming",
        badge: "Upcoming",
        message: `${task.title} is due in ${diffDays} ${diffDays === 1 ? "day" : "days"}.`,
        order: diffDays
      });
    }
  });

  return items.sort((a, b) => a.order - b.order);
}

function renderNotifications(allTasks) {
  const notifications = buildNotifications(allTasks);
  elements.notificationDot.hidden = notifications.length === 0;
  elements.notificationToggleBtn.setAttribute(
    "aria-label",
    notifications.length > 0
      ? `Notifications (${notifications.length} upcoming or overdue)`
      : "Notifications"
  );

  elements.notificationList.replaceChildren();

  if (notifications.length === 0) {
    const empty = document.createElement("p");
    empty.className = "tasks-notification-empty";
    empty.textContent = "No overdue or upcoming deadlines.";
    elements.notificationList.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  notifications.forEach((entry) => {
    const card = document.createElement("div");
    card.className = `tasks-notification-item tasks-notification-item--${entry.kind}`;

    const badge = document.createElement("span");
    badge.className = "tasks-notification-badge";
    badge.textContent = entry.badge;

    const msg = document.createElement("p");
    msg.className = "tasks-notification-msg";
    msg.textContent = entry.message;

    card.append(badge, msg);
    fragment.append(card);
  });

  elements.notificationList.append(fragment);
}

function setNotificationPanelOpen(isOpen) {
  elements.notificationPanel.hidden = !isOpen;
  elements.notificationToggleBtn.setAttribute("aria-expanded", String(isOpen));
}

// ---- Course & form helpers ------------------------------------------------

function getCourseLookup() {
  const courses = getAll(STORAGE_KEYS.COURSES);
  const lookup = new Map();

  courses.forEach((course, index) => {
    lookup.set(course.id, {
      name: course.name || course.code || "Unnamed course",
      color: course.color || COURSE_COLORS[index % COURSE_COLORS.length]
    });
  });

  return lookup;
}

function fillSelects() {
  const prioritySelect = elements.form.priority;
  const statusSelect = elements.form.status;
  const courseSelect = elements.form.courseId;

  prioritySelect.replaceChildren();
  PRIORITIES.forEach((priority) => {
    const option = document.createElement("option");
    option.value = priority;
    option.textContent = formatLabel(priority);
    prioritySelect.append(option);
  });

  statusSelect.replaceChildren();
  TASK_STATUSES.forEach((status) => {
    const option = document.createElement("option");
    option.value = status;
    option.textContent = formatLabel(status);
    statusSelect.append(option);
  });

  elements.filterStatus.replaceChildren(new Option("All", "all"));
  TASK_STATUSES.forEach((status) => {
    elements.filterStatus.append(new Option(formatLabel(status), status));
  });

  elements.filterPriority.replaceChildren(new Option("All", "all"));
  PRIORITIES.forEach((priority) => {
    elements.filterPriority.append(new Option(formatLabel(priority), priority));
  });

  fillCourseSelect(courseSelect);
}

function fillCourseSelect(courseSelect, preservedCourseId = "") {
  const courses = getAll(STORAGE_KEYS.COURSES);
  courseSelect.replaceChildren();

  const noneOption = document.createElement("option");
  noneOption.value = "";
  noneOption.textContent = "No course";
  courseSelect.append(noneOption);

  let hasPreservedCourse = preservedCourseId === "";

  courses.forEach((course) => {
    const option = document.createElement("option");
    option.value = course.id;
    option.textContent = course.name || course.code || "Unnamed course";
    if (course.id === preservedCourseId) {
      hasPreservedCourse = true;
    }
    courseSelect.append(option);
  });

  if (preservedCourseId && !hasPreservedCourse) {
    const missingOption = document.createElement("option");
    missingOption.value = preservedCourseId;
    missingOption.textContent = "Unknown course (deleted)";
    courseSelect.append(missingOption);
  }

  elements.courseHint.hidden = courses.length > 0;
}

function clearFieldError(field) {
  const input = elements.form[field];
  const errorEl = document.getElementById(`error-${field}`);
  if (input) {
    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");
  }
  if (errorEl) {
    errorEl.textContent = "";
  }
}

function clearErrors() {
  const fields = ["title", "dueDate", "priority", "status", "courseId"];
  fields.forEach(clearFieldError);
}

function showErrors(errors) {
  Object.entries(errors).forEach(([field, message]) => {
    const input = elements.form[field];
    const errorEl = document.getElementById(`error-${field}`);
    if (input) {
      input.classList.add("input-error");
      input.setAttribute("aria-invalid", "true");
    }
    if (errorEl) {
      errorEl.textContent = message;
    }
  });
}

function readForm() {
  return {
    title: elements.form.title.value.trim(),
    dueDate: elements.form.dueDate.value,
    priority: elements.form.priority.value,
    status: elements.form.status.value,
    // [Q38] Empty string represents no linked course.
    courseId: elements.form.courseId.value
  };
}

function resetForm() {
  state.editingId = null;
  state.isSubmitting = false;
  elements.submitBtn.disabled = false;
  elements.form.reset();
  clearErrors();

  if (PRIORITIES.includes("medium")) {
    elements.form.priority.value = "medium";
  }
  if (TASK_STATUSES.includes("pending")) {
    elements.form.status.value = "pending";
  }

  elements.modalTitle.textContent = "Add a new task";
  elements.modalSubtitle.textContent = "Keep the details concise and actionable.";
  elements.submitBtn.textContent = "Add task";
}

function openModal(trigger = null, preservedCourseId = "") {
  state.lastTrigger = trigger;
  setNotificationPanelOpen(false);
  fillCourseSelect(elements.form.courseId, preservedCourseId);
  if (preservedCourseId) {
    elements.form.courseId.value = preservedCourseId;
  }
  elements.modal.hidden = false;
  document.body.classList.add("no-scroll");
  elements.form.title.focus();
}

function closeModal() {
  elements.modal.hidden = true;
  document.body.classList.remove("no-scroll");
  resetForm();
  if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
    state.lastTrigger.focus();
  }
  state.lastTrigger = null;
}

function formatDueDate(dateString, isCompleted = false) {
  if (!dateString) {
    return { text: "No due date", overdue: false };
  }

  const diffDays = getDayDifference(dateString);
  const overdue = !isCompleted && diffDays !== null && diffDays < 0;

  if (diffDays === 0) return { text: "Due today", overdue: false };
  if (diffDays === 1) return { text: "Due tomorrow", overdue: false };
  if (diffDays === -1) {
    return { text: overdue ? "Due yesterday (Overdue)" : "Due yesterday", overdue };
  }

  const parts = dateString.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return { text: dateString, overdue };
  }

  const [year, month, day] = parts;
  const due = new Date(year, month - 1, day);
  const formatted = due.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });

  return {
    text: overdue ? `Overdue · ${formatted}` : `Due ${formatted}`,
    overdue
  };
}

function updateSummary(allTasks) {
  const total = allTasks.length;
  const completed = allTasks.filter((task) => task.status === "completed").length;
  const pending = total - completed;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  elements.statTotal.textContent = String(total);
  elements.statCompleted.textContent = String(completed);
  elements.statPending.textContent = String(pending);
  elements.statPercent.textContent = `${percent}%`;
  elements.statProgressBar.style.width = `${percent}%`;
  elements.statProgressTrack.setAttribute("aria-valuenow", String(percent));
}

function getFilteredAndSortedTasks(allTasks, courseLookup) {
  const query = state.searchQuery.trim().toLowerCase();

  const filtered = allTasks.filter((task) => {
    const matchesStatus =
      state.statusFilter === "all" || task.status === state.statusFilter;
    const matchesPriority =
      state.priorityFilter === "all" || task.priority === state.priorityFilter;

    if (!matchesStatus || !matchesPriority) {
      return false;
    }

<<<<<<< Updated upstream
    state.lastTrigger = null;
}

/* =========================================================
   12. TASK STATISTICS
========================================================= */

function updateSummary(tasks) {
    const total = tasks.length;

    const completed = tasks.filter(
        task => task.status === "completed"
    ).length;

    const pending = total - completed;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    elements.totalStat.textContent = total;
    elements.completedStat.textContent = completed;
    elements.pendingStat.textContent = pending;
    elements.percentStat.textContent = `${percentage}%`;

    elements.progressBar.style.width = `${percentage}%`;

    elements.progressTrack.setAttribute(
        "aria-valuenow",
        percentage
    );
}

/* =========================================================
   13. NOTIFICATIONS
========================================================= */

function buildNotifications(tasks) {
    const notifications = [];

    tasks.forEach(task => {
        if (task.status === "completed") return;

        const difference = getDayDifference(task.dueDate);

        if (difference === null) return;

        if (difference < 0) {
            notifications.push({
                type: "overdue",
                title: "Overdue",
                message: `${task.title} is overdue.`,
                order: difference
            });
        } else if (difference === 0) {
            notifications.push({
                type: "today",
                title: "Due today",
                message: `${task.title} is due today.`,
                order: 0
            });
        } else if (difference <= 3) {
            notifications.push({
                type: "upcoming",
                title: "Upcoming",
                message: `${task.title} is due in ${difference} ${
                    difference === 1 ? "day" : "days"
                }.`,
                order: difference
            });
        }
    });

    return notifications.sort((a, b) => a.order - b.order);
}

function renderNotifications(tasks) {
    const notifications = buildNotifications(tasks);

    elements.notificationDot.hidden =
        notifications.length === 0;

    elements.notificationList.replaceChildren();

    if (notifications.length === 0) {
        const message = document.createElement("p");

        message.textContent = "No upcoming or overdue tasks.";

        elements.notificationList.append(message);

        return;
=======
    if (!query) {
      return true;
>>>>>>> Stashed changes
    }

    const titleText = (task.title || "").toLowerCase();
    const courseName = task.courseId
      ? (courseLookup.get(task.courseId)?.name || "").toLowerCase()
      : "";

    return titleText.includes(query) || courseName.includes(query);
  });

  return [...filtered].sort((a, b) => {
    if (state.sortBy === "latest") {
      return (b.dueDate || "").localeCompare(a.dueDate || "");
    }
    if (state.sortBy === "priority") {
      const rankDiff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      if (rankDiff !== 0) return rankDiff;
    }
    const dateDiff = (a.dueDate || "").localeCompare(b.dueDate || "");
    if (dateDiff !== 0) return dateDiff;
    return (a.createdAt || "").localeCompare(b.createdAt || "");
  });
}

function buildTaskItem(task, courseLookup) {
  const isCompleted = task.status === "completed";

  const item = document.createElement("li");
  item.className = "card task-item";
  if (isCompleted) {
    item.classList.add("is-completed");
  }

  const topRow = document.createElement("div");
  topRow.className = "task-item-top";

  const headingGroup = document.createElement("div");
  headingGroup.className = "task-item-heading";

  const completeBtn = document.createElement("button");
  completeBtn.type = "button";
  completeBtn.className = "task-complete-btn";
  completeBtn.dataset.id = task.id;
  completeBtn.dataset.action = "complete";
  completeBtn.disabled = isCompleted;
  completeBtn.setAttribute(
    "aria-label",
    isCompleted ? `Task "${task.title}" completed` : `Mark "${task.title}" as completed`
  );
  completeBtn.title = isCompleted ? "Completed" : "Mark as completed";
  completeBtn.append(
    createSvgIcon([
      { tag: "polyline", attrs: { points: "20 6 9 17 4 12" } }
    ])
  );

  const titleEl = document.createElement("h3");
  titleEl.className = "task-title";
  titleEl.textContent = task.title;

  headingGroup.append(completeBtn, titleEl);

  const priorityBadge = document.createElement("span");
  const safePriority = PRIORITIES.includes(task.priority) ? task.priority : "low";
  priorityBadge.className = `task-priority-badge task-priority-badge--${safePriority}`;
  priorityBadge.textContent = formatLabel(safePriority);

  topRow.append(headingGroup, priorityBadge);

  const meta = document.createElement("div");
  meta.className = "task-meta";

  if (task.courseId) {
    const courseInfo = courseLookup.get(task.courseId);
    const courseEl = document.createElement("div");
    courseEl.className = "task-course";

    const dot = document.createElement("span");
    dot.className = "task-course-dot";
    dot.style.backgroundColor = courseInfo
      ? courseInfo.color
      : "var(--course-color-fallback)";

    const courseName = document.createElement("span");
    courseName.textContent = courseInfo ? courseInfo.name : "Unknown course";

    courseEl.append(dot, courseName);
    meta.append(courseEl);
  }

  const dueInfo = formatDueDate(task.dueDate, isCompleted);
  const dueEl = document.createElement("div");
  dueEl.className = "task-due";
  if (dueInfo.overdue) {
    dueEl.classList.add("is-overdue");
  }
  dueEl.append(
    createSvgIcon([
      { tag: "path", attrs: { d: "M8 2v4" } },
      { tag: "path", attrs: { d: "M16 2v4" } },
      { tag: "rect", attrs: { width: "18", height: "18", x: "3", y: "4", rx: "2" } },
      { tag: "path", attrs: { d: "M3 10h18" } }
    ])
  );
  const dueText = document.createElement("span");
  dueText.textContent = dueInfo.text;
  dueEl.append(dueText);
  meta.append(dueEl);

  const footer = document.createElement("div");
  footer.className = "task-item-footer";

  const statusPill = document.createElement("span");
  const safeStatus = TASK_STATUSES.includes(task.status) ? task.status : "pending";
  statusPill.className = `task-status-pill task-status-pill--${safeStatus}`;
  statusPill.textContent = formatLabel(safeStatus);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "icon-button task-action-btn";
  editBtn.dataset.id = task.id;
  editBtn.dataset.action = "edit";
  editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
  editBtn.title = "Edit task";
  editBtn.append(
    createSvgIcon([
      { tag: "path", attrs: { d: "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" } }
    ])
  );

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "icon-button task-action-btn task-action-btn--delete";
  deleteBtn.dataset.id = task.id;
  deleteBtn.dataset.action = "delete";
  deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
  deleteBtn.title = "Delete task";
  deleteBtn.append(
    createSvgIcon([
      { tag: "path", attrs: { d: "M3 6h18" } },
      { tag: "path", attrs: { d: "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" } },
      { tag: "path", attrs: { d: "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" } },
      { tag: "line", attrs: { x1: "10", y1: "11", x2: "10", y2: "17" } },
      { tag: "line", attrs: { x1: "14", y1: "11", x2: "14", y2: "17" } }
    ])
  );

  actions.append(editBtn, deleteBtn);
  footer.append(statusPill, actions);

  item.append(topRow, meta, footer);
  return item;
}

function renderTasks() {
  const allTasks = getAll(STORAGE_KEYS.TASKS);
  const courseLookup = getCourseLookup();

  updateSummary(allTasks);
  renderNotifications(allTasks);

  const visibleTasks = getFilteredAndSortedTasks(allTasks, courseLookup);
  elements.visibleCount.textContent =
    `${visibleTasks.length} ${visibleTasks.length === 1 ? "task" : "tasks"}`;

  elements.taskList.replaceChildren();
  elements.taskList.classList.toggle("is-list-view", state.viewMode === "list");

  if (visibleTasks.length === 0) {
    const hasAnyTasks = allTasks.length > 0;
    elements.emptyTitle.textContent = hasAnyTasks ? "No matching tasks" : "No tasks yet";
    elements.emptyMessage.textContent = hasAnyTasks
      ? "No tasks match your current filters or search."
      : 'No tasks yet. Click "Add task" to create your first task.';
    elements.emptyAddBtn.hidden = hasAnyTasks;
    elements.emptyBox.hidden = false;
    return;
  }

  elements.emptyBox.hidden = true;
  const fragment = document.createDocumentFragment();

  visibleTasks.forEach((task) => {
    fragment.append(buildTaskItem(task, courseLookup));
  });

  elements.taskList.append(fragment);
}

function completeTask(id) {
  const updated = update(STORAGE_KEYS.TASKS, id, { status: "completed" });
  if (!updated) {
    showFeedback("Could not update task status.", true);
    return;
  }
  renderTasks();
  showFeedback("Task marked as completed.");
}

function startEdit(id, triggerBtn) {
  const task = getAll(STORAGE_KEYS.TASKS).find((item) => item.id === id);
  if (!task) {
    return;
  }

  clearErrors();
  const preservedCourseId = task.courseId || "";

  state.editingId = id;
  elements.form.title.value = task.title || "";
  elements.form.dueDate.value = task.dueDate || "";
  elements.form.priority.value = PRIORITIES.includes(task.priority) ? task.priority : "medium";
  elements.form.status.value = TASK_STATUSES.includes(task.status) ? task.status : "pending";

  elements.modalTitle.textContent = "Edit task";
  elements.modalSubtitle.textContent = "Update the task details and save your changes.";
  elements.submitBtn.textContent = "Save changes";

  openModal(triggerBtn, preservedCourseId);
}

function deleteTask(id) {
  const sure = window.confirm("Delete this task?");
  if (!sure) {
    return;
  }

  const deleted = remove(STORAGE_KEYS.TASKS, id);
  if (!deleted) {
    showFeedback("Could not delete task.", true);
    return;
  }

  if (state.editingId === id) {
    closeModal();
  }

  renderTasks();
  showFeedback("Task deleted.");
}

function handleFormSubmit(event) {
  event.preventDefault();
  if (state.isSubmitting) {
    return;
  }

  clearErrors();

  const taskData = readForm();
  const result = validateTask(taskData);

  if (!result.isValid) {
    showErrors(result.errors);
    const firstInvalidField = Object.keys(result.errors)[0];
    if (firstInvalidField && elements.form[firstInvalidField]) {
      elements.form[firstInvalidField].focus();
    }
    return;
  }

  state.isSubmitting = true;
  elements.submitBtn.disabled = true;

  const isEditing = Boolean(state.editingId);
  const saved = isEditing
    ? update(STORAGE_KEYS.TASKS, state.editingId, taskData)
    : add(STORAGE_KEYS.TASKS, {
        ...taskData,
        createdAt: new Date().toISOString()
      });

  if (!saved) {
    state.isSubmitting = false;
    elements.submitBtn.disabled = false;
    showFeedback("Could not save task. Storage may be unavailable.", true);
    return;
  }

  closeModal();
  renderTasks();
  showFeedback(isEditing ? "Task updated." : "Task added.");
}

function handleFieldLiveValidation(event) {
  const field = event.target.name;
  if (!field) return;

  const input = elements.form[field];
  if (!input || !input.classList.contains("input-error")) {
    return;
  }

  const result = validateTask(readForm());
  if (!result.errors[field]) {
    clearFieldError(field);
  }
}

function setViewMode(mode) {
  state.viewMode = mode === "list" ? "list" : "cards";

  const isList = state.viewMode === "list";
  elements.viewListBtn.classList.toggle("is-active", isList);
  elements.viewListBtn.setAttribute("aria-pressed", String(isList));
  elements.viewCardsBtn.classList.toggle("is-active", !isList);
  elements.viewCardsBtn.setAttribute("aria-pressed", String(!isList));

  elements.taskList.classList.toggle("is-list-view", isList);
}

function bindEvents() {
  elements.themeToggleBtn.addEventListener("click", toggleTheme);

  elements.notificationToggleBtn.addEventListener("click", () => {
    setNotificationPanelOpen(elements.notificationPanel.hidden);
  });

  elements.notificationCloseBtn.addEventListener("click", () => {
    setNotificationPanelOpen(false);
  });

  document.addEventListener("click", (event) => {
    if (
      !elements.notificationPanel.hidden &&
      !event.target.closest(".tasks-notification-wrap")
    ) {
      setNotificationPanelOpen(false);
    }
  });

  elements.openModalBtn.addEventListener("click", () => {
    resetForm();
    openModal(elements.openModalBtn);
  });

  elements.emptyAddBtn.addEventListener("click", () => {
    resetForm();
    openModal(elements.emptyAddBtn);
  });

  elements.cancelBtn.addEventListener("click", closeModal);

  elements.modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-modal-close]")) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (!elements.modal.hidden) {
      closeModal();
    } else if (!elements.notificationPanel.hidden) {
      setNotificationPanelOpen(false);
    }
  });

  elements.form.addEventListener("submit", handleFormSubmit);
  elements.form.addEventListener("input", handleFieldLiveValidation);
  elements.form.addEventListener("change", handleFieldLiveValidation);

  elements.taskList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const { id, action } = button.dataset;
    if (action === "complete") completeTask(id);
    if (action === "edit") startEdit(id, button);
    if (action === "delete") deleteTask(id);
  });

  elements.filterStatus.addEventListener("change", (event) => {
    state.statusFilter = event.target.value;
    renderTasks();
  });

  elements.filterPriority.addEventListener("change", (event) => {
    state.priorityFilter = event.target.value;
    renderTasks();
  });

  elements.sortTasks.addEventListener("change", (event) => {
    state.sortBy = event.target.value;
    renderTasks();
  });

  elements.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    renderTasks();
  });

  elements.viewListBtn.addEventListener("click", () => setViewMode("list"));
  elements.viewCardsBtn.addEventListener("click", () => setViewMode("cards"));
}

function init() {
  renderNavbar();
  syncThemeUI();
  fillSelects();
  resetForm();
  bindEvents();
  renderTasks();
}

init();