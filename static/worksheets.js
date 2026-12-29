// Editable worksheet tables: add/remove rows and keep form field names in sync.
(function () {
  function fieldsetFor(tableId) {
    return Array.prototype.find.call(document.querySelectorAll("fieldset.worksheet-table"), function (fieldset) {
      return fieldset.dataset.tableId === tableId;
    });
  }

  function setup(fieldset) {
    if (fieldset.dataset.worksheetReady) return;
    fieldset.dataset.worksheetReady = "true";
    var table = fieldset.querySelector("table");
    var tbody = table.tBodies[0];
    var tableId = fieldset.dataset.tableId;
    var label = fieldset.querySelector("legend").textContent.trim();
    var addButton = fieldset.querySelector(".add-row");

    function renumber() {
      Array.prototype.forEach.call(tbody.rows, function (row, rowIndex) {
        var inputs = row.querySelectorAll("input[type='text']");
        Array.prototype.forEach.call(inputs, function (input, columnIndex) {
          input.name = "table_" + tableId + "_" + rowIndex + "_" + columnIndex;
          input.setAttribute("aria-label", label + " row " + (rowIndex + 1) + " column " + (columnIndex + 1));
        });
      });
    }
    fieldset._renumber = renumber;

    if (addButton) {
      addButton.addEventListener("click", function () {
        if (!tbody.rows.length) return;
        var clone = tbody.rows[tbody.rows.length - 1].cloneNode(true);
        clone.querySelectorAll("input").forEach(function (input) { input.value = ""; });
        tbody.appendChild(clone);
        renumber();
        var firstInput = clone.querySelector("input");
        if (firstInput) firstInput.focus();
      });
    }

    tbody.addEventListener("click", function (event) {
      var button = event.target.closest(".remove-row");
      if (!button) return;
      var row = button.closest("tr");
      if (tbody.rows.length === 1) row.querySelectorAll("input").forEach(function (input) { input.value = ""; });
      else row.remove();
      renumber();
    });
    renumber();
  }

  function initWorksheets() {
    document.querySelectorAll("fieldset.worksheet-table").forEach(setup);
  }

  function setRows(tableId, rows) {
    var fieldset = fieldsetFor(tableId);
    if (!fieldset) return;
    setup(fieldset);
    var tbody = fieldset.querySelector("table").tBodies[0];
    var columns = fieldset.querySelector("table").querySelectorAll("thead th").length - 1;
    rows = rows && rows.length ? rows : [[""]];
    while (tbody.rows.length > rows.length) tbody.deleteRow(tbody.rows.length - 1);
    while (tbody.rows.length < rows.length) {
      if (tbody.rows.length) tbody.appendChild(tbody.rows[tbody.rows.length - 1].cloneNode(true));
      else {
        var row = document.createElement("tr");
        for (var column = 0; column < columns; column += 1) {
          var cell = document.createElement("td");
          var input = document.createElement("input");
          input.type = "text";
          cell.appendChild(input);
          row.appendChild(cell);
        }
        var actions = document.createElement("td");
        actions.className = "row-actions";
        actions.innerHTML = '<button type="button" class="btn-link remove-row">Remove</button>';
        row.appendChild(actions);
        tbody.appendChild(row);
      }
    }
    Array.prototype.forEach.call(tbody.rows, function (row, rowIndex) {
      var inputs = row.querySelectorAll("input[type='text']");
      for (var column = 0; column < columns; column += 1) {
        if (inputs[column]) inputs[column].value = (rows[rowIndex] || [])[column] || "";
      }
    });
    if (fieldset._renumber) fieldset._renumber();
  }

  window.LogicTutorWorksheets = {init: initWorksheets, setRows: setRows};
  document.addEventListener("DOMContentLoaded", initWorksheets);
})();
