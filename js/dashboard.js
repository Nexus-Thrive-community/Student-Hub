console.log("StudentHub JavaScript is connected!");

/* ==========================================================================
   StudentHub — Dashboard JavaScript
   ========================================================================== */

(function () {
  "use strict";

  // 1. Update the welcome date
  function updateWelcomeDate() {
    const dateElement = document.querySelector(".welcome .date");

    if (!dateElement) return;

    const today = new Date();

    const formattedDate = today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric"
    });

    dateElement.textContent = formattedDate.toUpperCase();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    dateElement.setAttribute(
      "datetime",
      `${year}-${month}-${day}`
    );
  }

  // 2. Mobile sidebar navigation
  function initSidebar() {
    const sidebar = document.querySelector(".sidebar");
    const menuButton = document.querySelector(".sidebar-toggle");

    if (!sidebar || !menuButton) return;

    function setMenuState(isOpen) {
      sidebar.classList.toggle("menu-open", isOpen);

      menuButton.setAttribute(
        "aria-expanded",
        String(isOpen)
      );

      menuButton.setAttribute(
        "aria-label",
        isOpen
          ? "Close navigation menu"
          : "Open navigation menu"
      );

      menuButton.textContent = isOpen ? "✕" : "☰";
    }

    // Open or close the menu
    menuButton.addEventListener("click", function () {
      const isOpen = sidebar.classList.contains("menu-open");

      setMenuState(!isOpen);
    });

    // Close the menu after selecting a navigation link
    const navigationLinks = sidebar.querySelectorAll(
      ".sidebar-nav .nav-item a"
    );

    navigationLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        // Remove the active class from all navigation items
        navigationLinks.forEach(function (navLink) {
          navLink.closest(".nav-item").classList.remove("active");
          navLink.removeAttribute("aria-current");
        });

        // Highlight the selected navigation item
        const selectedItem = link.closest(".nav-item");

        if (selectedItem) {
          selectedItem.classList.add("active");
          link.setAttribute("aria-current", "page");
        }

        setMenuState(false);
      });
    });

    // Close the menu when clicking outside the sidebar
    document.addEventListener("click", function (event) {
      const isOpen = sidebar.classList.contains("menu-open");
      const clickedInsideSidebar = sidebar.contains(event.target);

      if (isOpen && !clickedInsideSidebar) {
        setMenuState(false);
      }
    });

    // Close the menu with the Escape key
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setMenuState(false);
      }
    });
  }

  // 3. Start dashboard features
  function initDashboard() {
    updateWelcomeDate();
    initSidebar();

    console.log("StudentHub dashboard initialized successfully!");
  }

  // Wait until the HTML is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDashboard);
  } else {
    initDashboard();
  }

})();
