// Ordering questions: drag items or use the accessible up/down buttons.
(function () {
  function initOrdering() {
    document.querySelectorAll("ul.order-list").forEach(function (list) {
      if (list.dataset.orderingReady) return;
      list.dataset.orderingReady = "true";
      var form = list.closest("form");
      var dragged = null;
      var hidden = form && form.querySelector('input[name="q_' + list.dataset.q + '"]');

      function sync() {
        if (!hidden) return;
        hidden.value = Array.prototype.map
          .call(list.children, function (li) { return li.dataset.index; })
          .join(",");
      }

      // Restore the learner's submitted order when feedback is rendered.
      if (hidden && hidden.value) {
        hidden.value.split(",").forEach(function (index) {
          var item = list.querySelector('li[data-index="' + index + '"]');
          if (item) list.appendChild(item);
        });
      }

      Array.prototype.forEach.call(list.children, function (li) { li.draggable = true; });
      list.addEventListener("click", function (event) {
        var button = event.target.closest("button");
        if (!button) return;
        var item = button.closest("li");
        if (button.classList.contains("up") && item.previousElementSibling) item.previousElementSibling.before(item);
        else if (button.classList.contains("down") && item.nextElementSibling) item.after(item.nextElementSibling);
        else return;
        sync();
      });
      list.addEventListener("dragstart", function (event) {
        var item = event.target.closest("li");
        if (!item) return;
        dragged = item;
        item.classList.add("dragging");
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", item.dataset.index);
      });
      list.addEventListener("dragover", function (event) {
        event.preventDefault();
        var target = event.target.closest("li");
        if (!target || !dragged || target === dragged) return;
        var bounds = target.getBoundingClientRect();
        if (event.clientY > bounds.top + bounds.height / 2) target.after(dragged);
        else target.before(dragged);
        sync();
      });
      list.addEventListener("drop", function (event) { event.preventDefault(); });
      list.addEventListener("dragend", function () {
        if (dragged) dragged.classList.remove("dragging");
        dragged = null;
        sync();
      });
      if (form) form.addEventListener("submit", sync);
      sync();
    });
  }

  window.LogicTutorOrdering = {init: initOrdering};
  document.addEventListener("DOMContentLoaded", initOrdering);
})();
