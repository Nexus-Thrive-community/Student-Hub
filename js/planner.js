/* =====================================================
   STUDENTHUB - STUDY PLANNER
   Owner: Eyerusalem

   Features:
   - Weekly calendar
   - Select a date
   - Add study sessions
   - Load saved courses
   - Validate sessions
   - Sort sessions
   - Delete sessions
===================================================== */

// Import shared functions
import { renderNavbar } from "./shared/navbar.js";

import {
    getAll,
    add,
    remove
} from "./shared/storage.js";

import {
    STORAGE_KEYS
} from "./shared/constants.js";

import {
    validateSession
} from "./shared/validators.js";


// =====================================================
// 1. INITIALIZE NAVBAR
// =====================================================

renderNavbar();


// =====================================================
// 2. GET HTML ELEMENTS
// =====================================================

const form = document.getElementById("session-form");

const formSection = document.getElementById("form-section");

const showFormButton = document.getElementById("show-form-btn");

const closeFormButton = document.getElementById("close-form-btn");

const dailyAddButton = document.getElementById("daily-add-btn");

const courseSelect = document.getElementById("session-course");

const courseHint = document.getElementById("course-hint");

const calendarDays = document.getElementById("calendar-days");

const monthHeading = document.getElementById("month-heading");

const weekRange = document.getElementById("week-range");

const previousWeekButton = document.getElementById("previous-week");

const nextWeekButton = document.getElementById("next-week");

const todayButton = document.getElementById("today-btn");

const selectedDateHeading = document.getElementById(
    "selected-date-heading"
);

const sessionList = document.getElementById("session-list");

const emptyMessage = document.getElementById("session-empty");

const allSessionList = document.getElementById("all-session-list");

const allSessionsEmpty = document.getElementById(
    "all-sessions-empty"
);

const weeklyHours = document.getElementById("weekly-hours");


// =====================================================
// 3. DATE VARIABLES
// =====================================================

const today = new Date();

today.setHours(0, 0, 0, 0);

let selectedDate = new Date(today);

let currentWeekStart = getWeekStart(today);


// =====================================================
// 4. DATE HELPER FUNCTIONS
// =====================================================

// Format a date as YYYY-MM-DD using local time.
function formatDate(date) {

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const day = String(date.getDate()).padStart(2, "0");

    return `${year} - $ {month}- $ {day}`;
}


// Convert YYYY-MM-DD into a local Date object.
function parseDate(dateString) {

    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day);
}


// Get Monday of the current week.
function getWeekStart(date) {

    const result = new Date(date);

    result.setHours(0, 0, 0, 0);

    const day = result.getDay();

    const difference = day === 0 ? -6 : 1 - day;

    result.setDate(result.getDate() + difference);

    return result;
}


// Add days to a date without changing the original.
function addDays(date, amount) {

    const result = new Date(date);

    result.setDate(result.getDate() + amount);

    return result;
}


// Format date for display.
function displayDate(date) {

    return date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
    });
}


// =====================================================
// 5. LOAD COURSES INTO DROPDOWN
// =====================================================

function fillCourseSelect() {

    const courses = getAll(STORAGE_KEYS.COURSES);

    courseSelect.replaceChildren();

    const firstOption = document.createElement("option");

    firstOption.value = "";
    firstOption.textContent = "Choose a course";

    courseSelect.appendChild(firstOption);


    courses.forEach((course) => {

        const option = document.createElement("option");

        option.value = course.id;

        option.textContent = course.code
            ? `${course.name} (${course.code})`
            : course.name;

        courseSelect.appendChild(option);

    });


    courseHint.hidden = courses.length > 0;
}


// =====================================================
// 6. SORT SESSIONS
// =====================================================

function sortSessions(sessions) {

    return [...sessions].sort((a, b) => {

        return (
            a.date.localeCompare(b.date) ||
            a.startTime.localeCompare(b.startTime)
        );

    });

}


// =====================================================
// 7. CREATE SESSION CARD
// =====================================================

function createSessionCard(session, courseNames, showDate = false) {

    const item = document.createElement("article");

    item.className = "session-item";


    const details = document.createElement("div");

    details.className = "session-details";


    const course = document.createElement("h3");

    course.className = "session-course";

    course.textContent =
        courseNames.get(session.courseId) ?? "Unknown course";


    const topic = document.createElement("p");

    topic.className = "session-topic";

    topic.textContent = session.topic;


    const time = document.createElement("p");

    time.className = "session-time";

    time.textContent =` ${session.startTime} - ${session.endTime}`;


    details.append(course, topic, time);


    if (showDate) {

        const date = document.createElement("p");

        date.className = "session-date";

        date.textContent = displayDate(parseDate(session.date));

        details.appendChild(date);

    }


    const deleteButton = document.createElement("button");

    deleteButton.type = "button";

    deleteButton.className = "delete-session-btn";

    deleteButton.textContent = "Delete";

    deleteButton.dataset.action = "delete";

    deleteButton.dataset.id = session.id;

    deleteButton.setAttribute(
        "aria-label",
        Delete `${session.topic}`
    );


    item.append(details, deleteButton);

    return item;
}


// =====================================================
// 8. DISPLAY DAILY SESSIONS
// =====================================================

function renderDailySessions() {

    const sessions = sortSessions(
        getAll(STORAGE_KEYS.SESSIONS)
    );

    const courses = getAll(STORAGE_KEYS.COURSES);

    const courseNames = new Map(
        courses.map(course => [course.id, course.name])
    );


    const selectedDateString = formatDate(selectedDate);


    const dailySessions = sessions.filter(session => {

        return session.date === selectedDateString;

    });


    selectedDateHeading.textContent = displayDate(selectedDate);


    sessionList.replaceChildren();


    emptyMessage.hidden = dailySessions.length > 0;


    dailySessions.forEach(session => {

        const card = createSessionCard(session, courseNames);

        sessionList.appendChild(card);

    });

}


// =====================================================
// 9. DISPLAY ALL SESSIONS
// =====================================================

function renderAllSessions() {

    const sessions = sortSessions(
        getAll(STORAGE_KEYS.SESSIONS)
    );

    const courses = getAll(STORAGE_KEYS.COURSES);

    const courseNames = new Map(
        courses.map(course => [course.id, course.name])
    );


    allSessionList.replaceChildren();

    allSessionsEmpty.hidden = sessions.length > 0;


    sessions.forEach(session => {

        const card = createSessionCard(
            session,
            courseNames,
            true
        );

        allSessionList.appendChild(card);

    });

}
// =====================================================
// 10. CALCULATE WEEKLY HOURS
// =====================================================

function calculateWeeklyHours(sessions) {

    let totalMinutes = 0;


    sessions.forEach(session => {

        const start = session.startTime.split(":").map(Number);

        const end = session.endTime.split(":").map(Number);


        const startMinutes = start[0] * 60 + start[1];

        const endMinutes = end[0] * 60 + end[1];


        totalMinutes += endMinutes - startMinutes;

    });


    return (totalMinutes / 60).toFixed(1);

}


// =====================================================
// 11. RENDER WEEKLY CALENDAR
// =====================================================

function renderCalendar() {

    const sessions = getAll(STORAGE_KEYS.SESSIONS);

    const selectedDateString = formatDate(selectedDate);


    calendarDays.replaceChildren();


    const weekDates = Array.from(
        { length: 7 },
        (_, index) => addDays(currentWeekStart, index)
    );


    const firstDay = weekDates[0];

    const lastDay = weekDates[6];


    monthHeading.textContent =
        firstDay.getMonth() === lastDay.getMonth()
            ? firstDay.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric"
            })
            :`${firstDay.toLocaleDateString("en-US", {
                month: "short"
            })} - ${lastDay.toLocaleDateString("en-US", {
                month: "short",
                year: "numeric"
            })}`;


    weekRange.textContent =
        `${firstDay.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric"
        })} - ${lastDay.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        })}`;


    weekDates.forEach(date => {

        const dateString = formatDate(date);

        const hasSessions = sessions.some(
            session => session.date === dateString
        );


        const dayButton = document.createElement("button");

        dayButton.type = "button";

        dayButton.className = "calendar-day";


        if (dateString === selectedDateString) {

            dayButton.classList.add("selected");

        }


        if (dateString === formatDate(today)) {

            dayButton.classList.add("today");

        }


        const dayName = document.createElement("span");

        dayName.className = "day-name";

        dayName.textContent = date.toLocaleDateString("en-US", {
            weekday: "short"
        });


        const dayNumber = document.createElement("span");

        dayNumber.className = "day-number";

        dayNumber.textContent = date.getDate();


        const indicator = document.createElement("span");

        indicator.className = "day-indicator";

        if (!hasSessions) {

            indicator.classList.add("empty");

        }


        dayButton.append(dayName, dayNumber, indicator);


        dayButton.addEventListener("click", () => {

            selectedDate = new Date(date);

            renderCalendar();

            renderDailySessions();

        });


        calendarDays.appendChild(dayButton);

    });


    const weekSessions = sessions.filter(session => {

        return (
            session.date >= formatDate(firstDay) &&
            session.date <= formatDate(lastDay)
        );

    });


    weeklyHours.textContent = calculateWeeklyHours(weekSessions);

}


// =====================================================
// 12. RENDER EVERYTHING
// =====================================================

function renderPlanner() {

    renderCalendar();

    renderDailySessions();

    renderAllSessions();

}


// =====================================================
// 13. FORM VISIBILITY
// =====================================================

function openForm() {

    formSection.hidden = false;

    fillCourseSelect();

    document.getElementById("session-date").value =
        formatDate(selectedDate);
        formSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


function closeForm() {

    formSection.hidden = true;

}


// =====================================================
// 14. CLEAR ERROR MESSAGES
// =====================================================

function clearErrors() {

    const errorFields = [
        "courseId",
        "date",
        "startTime",
        "endTime",
        "topic"
    ];


    errorFields.forEach(field => {

        const errorElement = document.getElementById(
            error-`${field}`
        );

        if (errorElement) {

            errorElement.textContent = "";

        }

    });

}


// =====================================================
// 15. DISPLAY VALIDATION ERRORS
// =====================================================

function displayErrors(errors) {

    Object.entries(errors).forEach(([field, message]) => {

        const errorElement = document.getElementById(
            error-`${field}`
        );

        if (errorElement) {

            errorElement.textContent = message;

        }

    });

}


// =====================================================
// 16. CREATE A STUDY SESSION
// =====================================================

form.addEventListener("submit", event => {

    event.preventDefault();

    clearErrors();


    const sessionData = {

        courseId: form.elements.courseId.value,

        date: form.elements.date.value,

        startTime: form.elements.startTime.value,

        endTime: form.elements.endTime.value,

        topic: form.elements.topic.value.trim()

    };


    // Use the team's shared validator.
    const result = validateSession(sessionData);


    if (!result.isValid) {

        displayErrors(result.errors);

        return;

    }


    // Save using shared storage.
    const savedSession = add(
        STORAGE_KEYS.SESSIONS,
        sessionData
    );


    if (!savedSession) {

        window.alert(
            "Unable to save your session. Please try again."
        );

        return;

    }


    // Show the newly created session's date.
    selectedDate = parseDate(sessionData.date);

    currentWeekStart = getWeekStart(selectedDate);


    form.reset();

    closeForm();

    renderPlanner();

});


// =====================================================
// 17. DELETE A STUDY SESSION
// =====================================================

function deleteSession(id) {

    const confirmed = window.confirm(
        "Are you sure you want to delete this study session?"
    );


    if (!confirmed) {

        return;

    }


    const deleted = remove(STORAGE_KEYS.SESSIONS, id);


    if (!deleted) {

        window.alert(
            "Unable to delete this session."
        );

        return;

    }


    renderPlanner();

}


// =====================================================
// 18. HANDLE DELETE BUTTONS
// =====================================================

// Event delegation for daily and all-session lists.
function handleSessionListClick(event) {

    const button = event.target.closest(
        'button[data-action="delete"]'
    );


    if (!button) {

        return;

    }


    deleteSession(button.dataset.id);

}


sessionList.addEventListener(
    "click",
    handleSessionListClick
);


allSessionList.addEventListener(
    "click",
    handleSessionListClick
);


// =====================================================
// 19. WEEK NAVIGATION
// =====================================================

previousWeekButton.addEventListener("click", () => {

    currentWeekStart = addDays(currentWeekStart, -7);

    selectedDate = new Date(currentWeekStart);

    renderPlanner();

});


nextWeekButton.addEventListener("click", () => {

    currentWeekStart = addDays(currentWeekStart, 7);

    selectedDate = new Date(currentWeekStart);

    renderPlanner();

});


todayButton.addEventListener("click", () => {

    selectedDate = new Date(today);

    currentWeekStart = getWeekStart(today);

    renderPlanner();

});
// =====================================================
// 20. BUTTON EVENTS
// =====================================================

showFormButton.addEventListener("click", openForm);

dailyAddButton.addEventListener("click", openForm);

closeFormButton.addEventListener("click", closeForm);


// =====================================================
// 21. INITIAL PAGE LOAD
// =====================================================
// =====================================================
// 21. HEADER ACTIONS
// =====================================================


// DARK MODE
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

themeToggle.addEventListener("click", () => {

    document.documentElement.classList.toggle("dark");

    const isDark = document.documentElement.classList.contains("dark");

    themeIcon.textContent = isDark ? "☀" : "☾";

});


// NOTIFICATIONS
const notificationButton = document.getElementById("notification-btn");

notificationButton.addEventListener("click", () => {

    window.alert("You have no new notifications.");

});


// PROFILE DROPDOWN
const profileButton = document.getElementById("profile-btn");
const profileDropdown = document.getElementById("profile-dropdown");

profileButton.addEventListener("click", () => {

    const isOpen = !profileDropdown.hidden;

    profileDropdown.hidden = isOpen;

    profileButton.setAttribute("aria-expanded", String(!isOpen));

});


// CLOSE PROFILE WHEN CLICKING OUTSIDE
document.addEventListener("click", (event) => {

    if (
        !profileButton.contains(event.target) &&
        !profileDropdown.contains(event.target)
    ) {

        profileDropdown.hidden = true;

        profileButton.setAttribute("aria-expanded", "false");

    }

});


// CLOSE PROFILE WITH ESCAPE KEY
document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {

        profileDropdown.hidden = true;

        profileButton.setAttribute("aria-expanded", "false");

    }

});

fillCourseSelect();

renderPlanner();