/* Small, local interactions for curriculum diagrams. No network or storage needed. */
(function () {
  "use strict";

  function initVisual(figure) {
    var controls = Array.prototype.slice.call(figure.querySelectorAll("[data-visual-control]"));
    var variants = Array.prototype.slice.call(figure.querySelectorAll("[data-visual-variant]"));
    if (!controls.length || !variants.length) return;
    var caption = figure.querySelector(".visual-caption");

    function select(value) {
      var selected = null;
      controls.forEach(function (control) {
        var active = control.dataset.visualControl === value;
        control.setAttribute("aria-pressed", active ? "true" : "false");
        if (active) selected = control;
      });
      variants.forEach(function (variant) {
        variant.hidden = variant.dataset.visualVariant !== value;
      });
      if (caption && selected && selected.dataset.caption) {
        caption.textContent = selected.dataset.caption;
      }
    }

    controls.forEach(function (control) {
      control.addEventListener("click", function () {
        select(control.dataset.visualControl);
      });
    });
    // Without JavaScript all three variants remain visible. With JavaScript,
    // start on the first relationship and let learners switch between them.
    select(controls[0].dataset.visualControl);
  }

  function init(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-visual]"), initVisual);
  }

  document.addEventListener("DOMContentLoaded", function () { init(document); });
  window.LogicTutorVisuals = { init: init };
})();
