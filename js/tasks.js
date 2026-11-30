
/* =========================================================
   STUDENTHUB - TASK MANAGER
   Developer: Bethelehem Eshetu
   Guide: 7
   Requirements: FR-TASK-01 to FR-TASK-07
========================================================= */

import { renderNavbar } from "./shared/navbar.js";

import {
    getAll,
    add,
    update,
    remove
} from "./shared/storage.js";

import {
    STORAGE_KEYS,
    PRIORITIES,
    TASK_STATUSES
} from "./shared/constants.js";

import { validateTask } from "./shared/validators.js";

/* =========================================================
   1. STATE
========================================================= */

const state = {
    editingId: null,
    statusFilter: "all",
    priorityFilter: "all",
    searchQuery: "",
    sortBy: "soonest",
    viewMode: "cards",
    isSubmitting: false,
    lastTrigger: null
};

const PRIORITY_RANK = {
    high: 3,
    medium: 2,
    low: 1
};

/* =========================================================
   2. HTML ELEMENTS
========================================================= */

const elements = {
    themeToggle: document.getElementById("theme-toggle"),
    moonIcon: document.getElementById("theme-icon-moon"),
    sunIcon: document.getElementById("theme-icon-sun"),

    notificationToggle: document.getElementById("notification-toggle"),
    notificationDot: document.getElementById("notification-dot"),
    notificationPanel: document.getElementById("notification-panel"),
    notificationClose: document.getElementById("notification-close"),
    notificationList: document.getElementById("notification-list"),

    openModal: document.getElementById("open-task-modal"),
    modal: document.getElementById("task-modal"),
    modalTitle: document.getElementById("task-modal-title"),
    modalSubtitle: document.getElementById("task-modal-subtitle"),

    form: document.getElementById("task-form"),
    submitButton: document.getElementById("task-submit"),
    cancelButton: document.getElementById("task-cancel"),
    courseHint: document.getElementById("course-hint"),

    statusFilter: document.getElementById("filter-status"),
    priorityFilter: document.getElementById("filter-priority"),
    sortSelect: document.getElementById("sort-tasks"),
    searchInput: document.getElementById("task-search"),

    listViewButton: document.getElementById("view-list"),
    cardsViewButton: document.getElementById("view-cards"),

    taskList: document.getElementById("task-list"),
    emptyBox: document.getElementById("task-empty"),
    emptyMessage: document.getElementById("task-empty-message"),
    visibleCount: document.getElementById("task-visible-count"),

    totalStat: document.getElementById("stat-total"),
    completedStat: document.getElementById("stat-completed"),
    pendingStat: document.getElementById("stat-pending"),
    percentStat: document.getElementById("stat-percent"),
    progressBar: document.getElementById("stat-progress-bar"),
    progressTrack: document.getElementById("stat-progress-track")
};

/* =========================================================
   3. HELPER FUNCTIONS
========================================================= */

function getField(name) {
    return elements.form.elements.namedItem(name);
}

function readCollection(key) {
    try {
        const records = getAll(key);
        return Array.isArray(records) ? records : [];
    } catch (error) {
        console.error("Unable to read stored data:", error);
        return [];
    }
}

function formatLabel(value) {
    if (!value) return "";

    return value.charAt(0).toUpperCase() + value.slice(1);
}

/* =========================================================
   4. DATE FUNCTIONS
========================================================= */

function parseISODate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return date;
}

function getDayDifference(value) {
    const dueDate = parseISODate(value);

    if (!dueDate) return null;

    const now = new Date();

    const today = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    );

    return Math.round(
        (dueDate.getTime() - today.getTime()) / 86400000
    );
}

function formatDueDate(value) {
    const date = parseISODate(value);

    if (!date) return "Invalid due date";

    const difference = getDayDifference(value);

    if (difference === 0) return "Due today";
    if (difference === 1) return "Due tomorrow";
    if (difference === -1) return "Due yesterday";

    const formatted = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
    });

    return `Due ${formatted}`;
}

/* =========================================================
   5. DARK MODE
========================================================= */

function syncTheme() {
    const isDark =
        document.documentElement.dataset.theme === "dark";

    if (elements.moonIcon) {
        elements.moonIcon.hidden = isDark;
    }

    if (elements.sunIcon) {
        elements.sunIcon.hidden = !isDark;
    }

    elements.themeToggle.setAttribute(
        "aria-pressed",
        String(isDark)
    );
}

function toggleTheme() {
    const isDark =
        document.documentElement.dataset.theme === "dark";

    document.documentElement.dataset.theme =
        isDark ? "light" : "dark";

    syncTheme();
}

/* =========================================================
   6. COURSE DROPDOWN
   FR-TASK-07
========================================================= */

function getCourseLookup() {
    const courses = readCollection(STORAGE_KEYS.COURSES);

    const lookup = new Map();

    courses.forEach(course => {
        lookup.set(course.id, {
            name: String(course.name || course.code || "Unnamed course")
        });
    });

    return lookup;
}

function fillCourseSelect() {
    const select = getField("courseId");

    const courses = readCollection(STORAGE_KEYS.COURSES);

    select.replaceChildren();

    const defaultOption = document.createElement("option");

    defaultOption.value = "";
    defaultOption.textContent = "No course";

    select.append(defaultOption);

    courses.forEach(course => {
        const option = document.createElement("option");

        option.value = course.id;
        option.textContent = String(
            course.name || course.code || "Unnamed course"
        );

        select.append(option);
    });

    if (elements.courseHint) {
        elements.courseHint.hidden = courses.length > 0;
    }
}

/* =========================================================
   7. FILL DROPDOWNS
========================================================= */

function fillSelects() {
    const prioritySelect = getField("priority");
    const statusSelect = getField("status");

    prioritySelect.replaceChildren();

    PRIORITIES.forEach(priority => {
        prioritySelect.add(
            new Option(formatLabel(priority), priority)
        );
    });

    statusSelect.replaceChildren();

    TASK_STATUSES.forEach(status => {
        statusSelect.add(
            new Option(formatLabel(status), status)
        );
    });

    elements.statusFilter.replaceChildren(
        new Option("All", "all")
    );

    TASK_STATUSES.forEach(status => {
        elements.statusFilter.add(
            new Option(formatLabel(status), status)
        );
    });

    elements.priorityFilter.replaceChildren(
        new Option("All", "all")
    );

    PRIORITIES.forEach(priority => {
        elements.priorityFilter.add(
            new Option(formatLabel(priority), priority)
        );
    });

    fillCourseSelect();
}

/* =========================================================
   8. VALIDATION
   FR-TASK-06
========================================================= */

function clearErrors() {
    const fields = [
        "title",
        "dueDate",
        "priority",
        "status",
        "courseId"
    ];

    fields.forEach(field => {
        const input = getField(field);
        const error = document.getElementById(`error-${field}`);

        if (input) {
            input.classList.remove("is-invalid");
            input.removeAttribute("aria-invalid");
        }

        if (error) {
            error.textContent = "";
        }
    });
}

function showErrors(errors) {
    Object.entries(errors).forEach(([field, message]) => {
        const input = getField(field);
        const error = document.getElementById(`error-${field}`);

        if (input) {
            input.classList.add("is-invalid");
            input.setAttribute("aria-invalid", "true");
        }

        if (error) {
            error.textContent = message;
        }
    });
}

/* =========================================================
   9. READ FORM DATA
========================================================= */

function readForm() {
    return {
        title: getField("title").value.trim(),
        dueDate: getField("dueDate").value,
        priority: getField("priority").value,
        status: getField("status").value,
        courseId: getField("courseId").value
    };
}

/* =========================================================
   10. RESET FORM
========================================================= */

function resetForm() {
    state.editingId = null;

    elements.form.reset();

    clearErrors();

    getField("priority").value = "medium";
    getField("status").value = "pending";

    elements.modalTitle.textContent = "Add a new task";

    elements.modalSubtitle.textContent =
        "Keep the details concise and actionable.";

    elements.submitButton.textContent = "Add task";
    elements.submitButton.disabled = false;

    elements.cancelButton.hidden = true;
}

/* =========================================================
   11. MODAL FUNCTIONS
========================================================= */

function openModal(trigger = null) {
    state.lastTrigger = trigger;

    setNotificationPanel(false);

    fillCourseSelect();

    elements.modal.hidden = false;

    document.body.classList.add("no-scroll");

    getField("title").focus();
}

function closeModal() {
    elements.modal.hidden = true;

    document.body.classList.remove("no-scroll");

    resetForm();

    if (state.lastTrigger) {
        state.lastTrigger.focus();
    }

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
    }

    const fragment = document.createDocumentFragment();

    notifications.forEach(notification => {
        const item = document.createElement("div");

        item.className = "tasks-notification-item";

        const title = document.createElement("strong");
        title.textContent = notification.title;

        const message = document.createElement("p");
        message.textContent = notification.message;

        item.append(title, message);

        fragment.append(item);
    });

    elements.notificationList.append(fragment);
}

function setNotificationPanel(open) {
    elements.notificationPanel.hidden = !open;

    elements.notificationToggle.setAttribute(
        "aria-expanded",
        String(open)
    );
}

/* =========================================================
   14. SEARCH, FILTER AND SORT
========================================================= */

function getFilteredTasks(tasks, courseLookup) {
    const query = state.searchQuery.toLowerCase().trim();

    const filtered = tasks.filter(task => {
        const matchesStatus =
            state.statusFilter === "all" ||
            task.status === state.statusFilter;

        const matchesPriority =
            state.priorityFilter === "all" ||
            task.priority === state.priorityFilter;

        if (!matchesStatus || !matchesPriority) {
            return false;
        }

        if (!query) return true;

        const title = String(task.title || "").toLowerCase();

        const courseName = String(
            courseLookup.get(task.courseId)?.name || ""
        ).toLowerCase();

        return (
            title.includes(query) ||
            courseName.includes(query)
        );
    });

    return filtered.sort((a, b) => {
        if (state.sortBy === "latest") {
            return b.dueDate.localeCompare(a.dueDate);
        }

        if (state.sortBy === "priority") {
            const difference =
                (PRIORITY_RANK[b.priority] || 0) -
                (PRIORITY_RANK[a.priority] || 0);

            if (difference !== 0) return difference;
        }

        return a.dueDate.localeCompare(b.dueDate);
    });
}

/* =========================================================
   15. CREATE SVG ICONS
========================================================= */

function createIcon(paths) {
    const namespace = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(namespace, "svg");

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach(({ tag, attrs }) => {
        const element = document.createElementNS(namespace, tag);

        Object.entries(attrs).forEach(([key, value]) => {
            element.setAttribute(key, value);
        });

        svg.append(element);
    });

    return svg;
}

/* =========================================================
   16. CREATE TASK CARD
========================================================= */

function buildTaskCard(task, courseLookup) {
    const completed = task.status === "completed";

    const item = document.createElement("li");

    item.className = "card task-card";

    if (completed) {
        item.classList.add("completed");
    }

    // Checkbox
    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = completed;
    checkbox.disabled = completed;

    checkbox.dataset.id = task.id;
    checkbox.dataset.action = "complete";

    checkbox.setAttribute(
        "aria-label",
        `Mark ${task.title} as completed`
    );

    // Main content
    const content = document.createElement("div");

    content.className = "task-card-content";

    // Title and priority
    const top = document.createElement("div");

    top.className = "task-card-top";

    const title = document.createElement("h3");

    title.className = "task-card-title";
    title.textContent = task.title;

    const priority = document.createElement("span");

    priority.className =
        `task-priority task-priority--${task.priority}`;

    priority.textContent = formatLabel(task.priority);

    top.append(title, priority);

    // Course
    const details = document.createElement("div");

    details.className = "task-card-details";

    if (task.courseId) {
        const course = courseLookup.get(task.courseId);

        const courseElement = document.createElement("div");

        courseElement.className = "task-course";

        const dot = document.createElement("span");
        dot.className = "task-course-dot";

        const name = document.createElement("span");

        name.textContent = course
            ? course.name
            : "Unknown course";

        courseElement.append(dot, name);

        details.append(courseElement);
    }

    // Due date
    const due = document.createElement("div");

    due.className = "task-due-date";

    due.append(
        createIcon([
            {
                tag: "rect",
                attrs: {
                    x: "3",
                    y: "4",
                    width: "18",
                    height: "18",
                    rx: "2"
                }
            },
            {
                tag: "path",
                attrs: {
                    d: "M16 2v4M8 2v4M3 10h18"
                }
            }
        ])
    );

    const dueText = document.createElement("span");

    dueText.textContent = formatDueDate(task.dueDate);

    due.append(dueText);

    details.append(due);

    // Status
    const status = document.createElement("span");

    status.className =
        `task-status task-status--${task.status}`;

    status.textContent = formatLabel(task.status);

    content.append(top, details, status);

    // Action buttons
    const actions = document.createElement("div");

    actions.className = "task-card-actions";

    const editButton = document.createElement("button");

    editButton.type = "button";
    editButton.className = "task-action-btn";
    editButton.dataset.id = task.id;
    editButton.dataset.action = "edit";
    editButton.title = "Edit task";

    editButton.setAttribute(
        "aria-label",
        `Edit ${task.title}`
    );

    editButton.append(
        createIcon([
            {
                tag: "path",
                attrs: { d: "M12 20h9" }
            },
            {
                tag: "path",
                attrs: { d: "M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" }
            }
        ])
    );

    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.className = "task-action-btn delete";
    deleteButton.dataset.id = task.id;
    deleteButton.dataset.action = "delete";
    deleteButton.title = "Delete task";

    deleteButton.setAttribute(
        "aria-label",
        `Delete ${task.title}`
    );

    deleteButton.append(
        createIcon([
            {
                tag: "path",
                attrs: { d: "M3 6h18" }
            },
            {
                tag: "path",
                attrs: { d: "M8 6V4h8v2" }
            },
            {
                tag: "path",
                attrs: { d: "M19 6l-1 14H6L5 6" }
            },
            {
                tag: "path",
                attrs: { d: "M10 11v6M14 11v6" }
            }
        ])
    );

    actions.append(editButton, deleteButton);

    item.append(checkbox, content, actions);

    return item;
}

/* =========================================================
   17. RENDER TASKS
   FR-TASK-02
========================================================= */

function renderTasks() {
    const tasks = readCollection(STORAGE_KEYS.TASKS);

    const courseLookup = getCourseLookup();

    updateSummary(tasks);

    renderNotifications(tasks);

    const visibleTasks = getFilteredTasks(
        tasks,
        courseLookup
    );

    elements.taskList.replaceChildren();

    elements.taskList.dataset.view = state.viewMode;

    if (elements.visibleCount) {
        elements.visibleCount.textContent =
            `${visibleTasks.length} ${
                visibleTasks.length === 1 ? "task" : "tasks"
            }`;
    }

    if (visibleTasks.length === 0) {
        elements.emptyBox.hidden = false;

        if (elements.emptyMessage) {
            elements.emptyMessage.textContent =
                tasks.length === 0
                    ? 'No tasks yet. Click "Add task" to create your first task.'
                    : "No tasks match your current search or filters.";
        }

        return;
    }

    elements.emptyBox.hidden = true;

    const fragment = document.createDocumentFragment();

    visibleTasks.forEach(task => {
        fragment.append(
            buildTaskCard(task, courseLookup)
        );
    });

    elements.taskList.append(fragment);
}

/* =========================================================
   18. COMPLETE TASK
   FR-TASK-04
========================================================= */

function completeTask(id) {
    try {
        const result = update(
            STORAGE_KEYS.TASKS,
            id,
            { status: "completed" }
        );

        if (!result) {
            window.alert("Unable to complete this task.");
            renderTasks();
            return;
        }

        renderTasks();

    } catch (error) {
        window.alert("Unable to complete this task.");
        renderTasks();
    }
}

/* =========================================================
   19. EDIT TASK
   FR-TASK-03
========================================================= */

function startEdit(id, trigger) {
    const task = readCollection(STORAGE_KEYS.TASKS)
        .find(item => item.id === id);

    if (!task) {
        window.alert("Task not found.");
        return;
    }

    openModal(trigger);

    clearErrors();

    state.editingId = id;

    getField("title").value = task.title || "";
    getField("dueDate").value = task.dueDate || "";
    getField("priority").value = task.priority;
    getField("status").value = task.status;
    getField("courseId").value = task.courseId || "";

    elements.modalTitle.textContent = "Edit task";

    elements.modalSubtitle.textContent =
        "Update the task details and save your changes.";

    elements.submitButton.textContent = "Save changes";

    elements.cancelButton.hidden = false;

    getField("title").focus();
}

/* =========================================================
   20. DELETE TASK
   FR-TASK-05
========================================================= */

function deleteTask(id) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
        const result = remove(STORAGE_KEYS.TASKS, id);

        if (!result) {
            window.alert("Unable to delete this task.");
            return;
        }

        if (state.editingId === id) {
            closeModal();
        }

        renderTasks();

    } catch (error) {
        window.alert("Unable to delete this task.");
    }
}

/* =========================================================
   21. ADD AND UPDATE TASKS
   FR-TASK-01, FR-TASK-03, FR-TASK-06
========================================================= */

function handleFormSubmit(event) {
    event.preventDefault();

    if (state.isSubmitting) return;

    clearErrors();

    const taskData = readForm();

    const validation = validateTask(taskData);

    if (!validation.isValid) {
        showErrors(validation.errors);

        const firstError = Object.keys(validation.errors)[0];

        if (firstError && getField(firstError)) {
            getField(firstError).focus();
        }

        return;
    }

    state.isSubmitting = true;

    elements.submitButton.disabled = true;

    try {
        let result;

        if (state.editingId !== null) {
            result = update(
                STORAGE_KEYS.TASKS,
                state.editingId,
                taskData
            );
        } else {
            result = add(
                STORAGE_KEYS.TASKS,
                {
                    ...taskData,
                    createdAt: new Date().toISOString()
                }
            );
        }

        if (!result) {
            window.alert(
                "Unable to save your task. Please try again."
            );

            return;
        }

        closeModal();

        renderTasks();

    } catch (error) {
        window.alert(
            "Something went wrong while saving your task."
        );
    } finally {
        state.isSubmitting = false;

        elements.submitButton.disabled = false;
    }
}

/* =========================================================
   22. LIST AND CARD VIEW
========================================================= */

function setViewMode(mode) {
    state.viewMode = mode === "list" ? "list" : "cards";

    const isList = state.viewMode === "list";

    elements.listViewButton.classList.toggle(
        "is-active",
        isList
    );

    elements.cardsViewButton.classList.toggle(
        "is-active",
        !isList
    );

    elements.listViewButton.setAttribute(
        "aria-pressed",
        String(isList)
    );

    elements.cardsViewButton.setAttribute(
        "aria-pressed",
        String(!isList)
    );

    renderTasks();
}

/* =========================================================
   23. EVENT LISTENERS
========================================================= */

function bindEvents() {

    // Theme
    elements.themeToggle.addEventListener(
        "click",
        toggleTheme
    );

    // Notifications
    elements.notificationToggle.addEventListener(
        "click",
        () => {
            setNotificationPanel(
                elements.notificationPanel.hidden
            );
        }
    );

    elements.notificationClose.addEventListener(
        "click",
        () => setNotificationPanel(false)
    );

    document.addEventListener("click", event => {
        if (
            !elements.notificationPanel.hidden &&
            !event.target.closest(".tasks-notification-wrap")
        ) {
            setNotificationPanel(false);
        }
    });

    // Add task
    elements.openModal.addEventListener(
        "click",
        () => {
            resetForm();
            openModal(elements.openModal);
        }
    );

    // Cancel
    elements.cancelButton.addEventListener(
        "click",
        closeModal
    );

    // Close modal
    elements.modal.addEventListener("click", event => {
        if (event.target.closest("[data-modal-close]")) {
            closeModal();
        }
    });

    // Keyboard controls
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            if (!elements.modal.hidden) {
                closeModal();
            } else if (!elements.notificationPanel.hidden) {
                setNotificationPanel(false);
            }
        }
    });

    // Form submission
    elements.form.addEventListener(
        "submit",
        handleFormSubmit
    );

    // Clear validation errors when editing fields
    [
        "title",
        "dueDate",
        "priority",
        "status",
        "courseId"
    ].forEach(field => {
        const control = getField(field);

        const eventName =
            control.tagName === "SELECT" ? "change" : "input";

        control.addEventListener(eventName, () => {
            control.classList.remove("is-invalid");

            control.removeAttribute("aria-invalid");

            const error = document.getElementById(
                `error-${field}`
            );

            if (error) error.textContent = "";
        });
    });

    // Complete task
    elements.taskList.addEventListener("change", event => {
        const checkbox = event.target.closest(
            'input[data-action="complete"]'
        );

        if (checkbox && checkbox.checked) {
            completeTask(checkbox.dataset.id);
        }
    });

    // Edit and delete task
    elements.taskList.addEventListener("click", event => {
        const button = event.target.closest("button");

        if (!button) return;

        const { id, action } = button.dataset;

        if (action === "edit") {
            startEdit(id, button);
        }

        if (action === "delete") {
            deleteTask(id);
        }
    });

    // Status filter
    elements.statusFilter.addEventListener(
        "change",
        event => {
            state.statusFilter = event.target.value;
            renderTasks();
        }
    );

    // Priority filter
    elements.priorityFilter.addEventListener(
        "change",
        event => {
            state.priorityFilter = event.target.value;
            renderTasks();
        }
    );

    // Sorting
    elements.sortSelect.addEventListener(
        "change",
        event => {
            state.sortBy = event.target.value;
            renderTasks();
        }
    );

    // Search
    elements.searchInput.addEventListener(
        "input",
        event => {
            state.searchQuery = event.target.value;
            renderTasks();
        }
    );

    // View buttons
    elements.listViewButton.addEventListener(
        "click",
        () => setViewMode("list")
    );

    elements.cardsViewButton.addEventListener(
        "click",
        () => setViewMode("cards")
    );
}

/* =========================================================
   24. INITIALIZE TASK MANAGER
========================================================= */

function init() {
    renderNavbar();

    syncTheme();

    fillSelects();

    resetForm();

    bindEvents();

    renderTasks();
}

init();
