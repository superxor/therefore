// Persistent light/dark theme control for both server and static deployments.
(function () {
  var STORAGE_KEY = "logictutor.theme.v1";

  function currentTheme() {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }

  function updateControl() {
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    var theme = currentTheme();
    var next = theme === "dark" ? "light" : "dark";
    var label = button.querySelector(".theme-label");
    var icon = button.querySelector(".theme-icon");
    button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    button.setAttribute("aria-label", "Switch to " + next + " theme");
    button.title = "Switch to " + next + " theme";
    if (label) label.textContent = next === "dark" ? "Dark" : "Light";
    if (icon) icon.textContent = theme === "dark" ? "☀" : "◐";
  }

  function initTheme() {
    var button = document.getElementById("theme-toggle");
    if (!button) return;
    updateControl();
    button.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (error) {
        // The visual toggle still works when storage is unavailable.
      }
      updateControl();
    });
  }

  window.LogicTutorTheme = {init: initTheme, current: currentTheme};
  document.addEventListener("DOMContentLoaded", initTheme);
})();
