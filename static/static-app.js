/* Static/GitHub Pages runtime. All learner data stays in localStorage. */
(function () {
  "use strict";

  var DATA = window.LOGICTUTOR_DATA || {};
  var PAGE = window.LOGICTUTOR_PAGE || {};
  var STORAGE_KEY = "logictutor.static.v1";
  var TRACKS = [
    ["orientation", "Orientation"],
    ["reasoning", "Logical Reasoning"],
    ["systems", "Systems Engineering"],
    ["ai", "AI-Augmented Reasoning"]
  ];
  var currentReview = [];

  function freshState() {
    return {
      version: 1,
      completions: {},
      quizAttempts: {},
      notes: {},
      journals: {},
      worksheets: {},
      planning: {},
      labs: [],
      exerciseAttempts: {},
      review: {},
      oral: {},
      meta: {}
    };
  }

  function loadState() {
    var base = freshState();
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return base;
      Object.keys(base).forEach(function (key) {
        if (saved[key] !== undefined && saved[key] !== null) base[key] = saved[key];
      });
      if (!Array.isArray(base.labs)) base.labs = [];
      return base;
    } catch (error) {
      return base;
    }
  }

  var state = loadState();

  function saveState() {
    state.meta = state.meta || {};
    state.meta.lastSaved = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      notify(null, "Browser storage is full or unavailable. Export your work and try again.", true);
      return false;
    }
  }

  function esc(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, function (character) {
      return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[character];
    });
  }

  function keyFor(moduleId, lessonId) {
    return moduleId + "/" + lessonId;
  }

  function splitKey(key) {
    var parts = String(key).split("/");
    return {moduleId: parts[0] || "", lessonId: parts.slice(1).join("/")};
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function todayISO() {
    var date = new Date();
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function addDays(iso, days) {
    var date = new Date(iso + "T00:00:00");
    date.setDate(date.getDate() + days);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function notify(target, message, isError) {
    var container = target && target.querySelector ? target : null;
    var status = container && container.querySelector(".static-status");
    if (!status) {
      status = document.createElement("p");
      status.className = "quiz-feedback static-status " + (isError ? "bad" : "ok");
      status.setAttribute("role", "status");
      (container || document.body).appendChild(status);
    }
    status.className = "quiz-feedback static-status " + (isError ? "bad" : "ok");
    status.textContent = message;
  }

  function renderMath() {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [
          {left: "$$", right: "$$", display: true},
          {left: "$", right: "$", display: false}
        ],
        throwOnError: false
      });
    }
  }

  var lessonIndex = {};
  (DATA.modules || []).forEach(function (module) {
    (module.lessons || []).forEach(function (lesson) {
      lessonIndex[keyFor(module.id, lesson.slug)] = {module: module, lesson: lesson};
    });
  });

  function moduleById(moduleId) {
    return (DATA.modules || []).find(function (module) { return module.id === moduleId; });
  }

  function lessonByKey(key) {
    return lessonIndex[key] || null;
  }

  function flatLessons() {
    var result = [];
    (DATA.modules || []).forEach(function (module) {
      (module.lessons || []).forEach(function (lesson) {
        result.push({module: module, lesson: lesson});
      });
    });
    return result;
  }

  function lessonUrl(moduleId, lessonId) {
    return PAGE.root + "learn/" + encodeURIComponent(moduleId) + "/" + encodeURIComponent(lessonId) + "/index.html";
  }

  function pageUrl(name) {
    if (!name || name === "/") return PAGE.root + "index.html";
    return PAGE.root + name.replace(/^\//, "") + "/index.html";
  }

  function bestAttempt(moduleId, lessonId) {
    var attempts = (state.quizAttempts[keyFor(moduleId, lessonId)] || []).slice();
    if (!attempts.length) return null;
    attempts.sort(function (a, b) {
      var ratioA = a.total ? a.score / a.total : 0;
      var ratioB = b.total ? b.score / b.total : 0;
      return ratioB - ratioA || String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
    return attempts[0];
  }

  function recordAttempt(moduleId, lessonId, score, total) {
    var key = keyFor(moduleId, lessonId);
    state.quizAttempts[key] = state.quizAttempts[key] || [];
    state.quizAttempts[key].push({score: score, total: total, createdAt: nowISO()});
  }

  function isComplete(moduleId, lessonId) {
    return Boolean(state.completions[keyFor(moduleId, lessonId)]);
  }

  function setComplete(moduleId, lessonId, complete) {
    var key = keyFor(moduleId, lessonId);
    if (complete) state.completions[key] = nowISO();
    else delete state.completions[key];
    saveState();
  }

  function recordLab(moduleId, lessonId, scenarioId, correct) {
    state.labs.push({moduleId: moduleId, lessonId: lessonId, scenarioId: scenarioId, correct: Boolean(correct), createdAt: nowISO()});
  }

  function labProgress(moduleId, lessonId, scenarioIds) {
    var progress = {};
    scenarioIds.forEach(function (id) { progress[id] = {attempts: 0, solved: false}; });
    state.labs.forEach(function (attempt) {
      if (attempt.moduleId !== moduleId || attempt.lessonId !== lessonId || !progress[attempt.scenarioId]) return;
      progress[attempt.scenarioId].attempts += 1;
      progress[attempt.scenarioId].solved = progress[attempt.scenarioId].solved || Boolean(attempt.correct);
    });
    return progress;
  }

  function noteFor(moduleId, lessonId) {
    var value = state.notes[keyFor(moduleId, lessonId)];
    if (typeof value === "string") return {body: value, updatedAt: ""};
    return value || {body: "", updatedAt: ""};
  }

  function journalFor(moduleId, lessonId) {
    var value = state.journals[keyFor(moduleId, lessonId)];
    if (!value) return {fields: {}, updatedAt: ""};
    return value.fields ? value : {fields: value, updatedAt: ""};
  }

  function worksheetFor(moduleId, lessonId) {
    return state.worksheets[keyFor(moduleId, lessonId)] || {fields: {}, tables: {}, updatedAt: ""};
  }

  function reviewKey(moduleId, lessonId, qid) {
    return JSON.stringify([moduleId, lessonId, qid]);
  }

  function recordReview(moduleId, lessonId, qid, correct, persist) {
    var key = reviewKey(moduleId, lessonId, qid);
    var old = state.review[key] || {due: todayISO(), interval: 0, ease: 2.5, reps: 0, lapses: 0};
    var interval = Number(old.interval) || 0;
    var ease = Number(old.ease) || 2.5;
    var reps = Number(old.reps) || 0;
    var lapses = Number(old.lapses) || 0;
    var due;
    if (correct) {
      reps += 1;
      interval = interval <= 0 ? 1 : Math.min(60, Math.round(interval * ease));
      ease = Math.min(3, ease + 0.05);
      due = addDays(todayISO(), interval);
    } else {
      reps = 0;
      lapses += 1;
      interval = 0;
      due = todayISO();
    }
    state.review[key] = {due: due, interval: interval, ease: ease, reps: reps, lapses: lapses};
    if (persist !== false) saveState();
  }

  function dueReviewItems() {
    var today = todayISO();
    return Object.keys(state.review).map(function (key) {
      var ids = JSON.parse(key);
      return {
        moduleId: ids[0], lessonId: ids[1], qid: ids[2],
        due: state.review[key].due,
        interval: state.review[key].interval,
        ease: state.review[key].ease,
        reps: state.review[key].reps,
        lapses: state.review[key].lapses
      };
    }).filter(function (item) { return item.due <= today; }).sort(function (a, b) {
      return a.due.localeCompare(b.due) || a.moduleId.localeCompare(b.moduleId) || a.lessonId.localeCompare(b.lessonId);
    });
  }

  function readSubmission(form, question, name) {
    var data = new FormData(form);
    var field = "q_" + name;
    var kind = question.type;
    var raw;
    var value = null;
    if (kind === "mc" || kind === "gap") {
      raw = data.get(field);
      value = raw === null || raw === "" ? null : Number.parseInt(raw, 10);
      if (!Number.isFinite(value)) value = null;
    } else if (kind === "ms") {
      raw = data.getAll(field);
      value = raw.map(function (item) { return Number.parseInt(item, 10); }).filter(function (item) { return Number.isFinite(item); }).sort(function (a, b) { return a - b; });
    } else if (kind === "numeric") {
      raw = data.get(field);
      if (raw === null || String(raw).trim() === "") value = null;
      else {
        value = Number(raw);
        if (!Number.isFinite(value)) value = null;
      }
    } else if (kind === "order") {
      raw = data.get(field) || "";
      value = String(raw).split(",").filter(function (item) { return item !== ""; }).map(function (item) { return Number.parseInt(item, 10); }).filter(function (item) { return Number.isFinite(item); });
    } else if (kind === "write") {
      raw = data.get(field) || "";
    } else {
      raw = data.get(field);
    }
    return {raw: raw, value: value};
  }

  function isCorrect(question, submission) {
    var value = submission.value;
    if (question.type === "mc" || question.type === "gap") return value === question.answer;
    if (question.type === "ms") return JSON.stringify(value) === JSON.stringify((question.answers || []).slice().sort(function (a, b) { return a - b; }));
    if (question.type === "numeric") {
      if (value === null || value === undefined) return false;
      return Math.abs(value - Number(question.answer)) <= Number(question.tolerance === undefined ? 1e-9 : question.tolerance);
    }
    if (question.type === "order") return JSON.stringify(value) === JSON.stringify(question.order || []);
    return false;
  }

  function correctDisplay(question) {
    var options = question.options || [];
    if (question.type === "mc" || question.type === "gap") return String(options[question.answer] || "");
    if (question.type === "ms") return (question.answers || []).map(function (index) { return options[index]; }).join("; ");
    if (question.type === "numeric") return String(question.answer);
    if (question.type === "order") return (question.order || []).map(function (index) { return options[index]; }).join(" → ");
    return "";
  }

  function gradeQuestion(question, form, name) {
    var submission = readSubmission(form, question, name);
    if (question.type === "write") return {id: name, correct: null, raw: submission.raw, correct_answer: ""};
    return {id: name, correct: isCorrect(question, submission), raw: submission.raw, correct_answer: correctDisplay(question)};
  }

  function rawArray(raw) {
    if (Array.isArray(raw)) return raw.map(String);
    if (raw === undefined || raw === null || raw === "") return [];
    return String(raw).split(",");
  }

  function feedbackHTML(question, result) {
    var label;
    if (result.correct === null || result.correct === undefined) label = "Self-graded.";
    else if (result.correct) label = "✓ Correct.";
    else label = "✗ Not quite." + (question.type === "write" ? "" : " Correct answer: " + correctDisplay(question) + ".");
    return "<strong>" + esc(label) + "</strong> " + esc(question.explanation || "");
  }

  function hintsHTML(hints) {
    if (!hints || !hints.length) return "";
    return hints.map(function (hint, index) {
      return "<details class=\"hint-tier\"><summary>Hint " + (index + 1) + (index === hints.length - 1 ? " (outline)" : "") + "</summary><p>" + esc(hint) + "</p></details>";
    }).join("");
  }

  function questionHTML(entry, raw, result, number) {
    var question = entry.q;
    var name = entry.name || question.id;
    var field = "q_" + name;
    var hasResult = result !== undefined && result !== null;
    var resultClass = hasResult ? (result.correct === null ? "" : result.correct ? "ok" : "bad") : "";
    var html = "<fieldset class=\"quiz-q " + resultClass + "\" data-question-name=\"" + esc(name) + "\">";
    html += "<legend><span class=\"qnum\">" + (number || 1) + ".</span> " + esc(question.prompt) + "</legend>";
    if (question.type === "mc" || question.type === "gap") {
      (question.options || []).forEach(function (option, index) {
        html += "<label class=\"quiz-opt\"><input type=\"radio\" name=\"" + esc(field) + "\" value=\"" + index + "\"" + (String(raw) === String(index) && raw !== null && raw !== undefined && raw !== "" ? " checked" : "") + "><span>" + esc(option) + "</span></label>";
      });
    } else if (question.type === "ms") {
      var selected = rawArray(raw);
      (question.options || []).forEach(function (option, index) {
        html += "<label class=\"quiz-opt\"><input type=\"checkbox\" name=\"" + esc(field) + "\" value=\"" + index + "\"" + (selected.indexOf(String(index)) >= 0 ? " checked" : "") + "><span>" + esc(option) + "</span></label>";
      });
    } else if (question.type === "numeric") {
      html += "<label class=\"quiz-opt\"><span class=\"quiz-num-label\">Your answer:</span><input class=\"quiz-num\" type=\"number\" step=\"any\" name=\"" + esc(field) + "\" value=\"" + esc(raw === undefined || raw === null ? "" : raw) + "\"></label>";
    } else if (question.type === "order") {
      var order = rawArray(raw).length ? rawArray(raw) : (question.options || []).map(function (_, index) { return String(index); });
      html += "<p class=\"quiz-order-hint\">Drag items, or use ▲ ▼ to arrange them, then submit.</p><ul class=\"order-list\" data-q=\"" + esc(name) + "\">";
      order.forEach(function (index) {
        var option = (question.options || [])[Number(index)] || "";
        html += "<li data-index=\"" + esc(index) + "\"><span class=\"order-text\">" + esc(option) + "</span><span class=\"order-btns\"><button type=\"button\" class=\"up\" aria-label=\"Move up\">▲</button><button type=\"button\" class=\"down\" aria-label=\"Move down\">▼</button></span></li>";
      });
      html += "</ul><input type=\"hidden\" name=\"" + esc(field) + "\" value=\"" + esc(raw || "") + "\">";
    } else if (question.type === "write") {
      var saved = entry.saved || {};
      var text = raw !== undefined && raw !== null ? raw : (saved.text || "");
      var checked = saved.rubricChecked || (result && result.rubricChecked) || [];
      html += "<p class=\"quiz-order-hint\">Write your proof or answer here. Save it before revealing the model; grade yourself against the rubric afterwards.</p>";
      html += "<textarea class=\"write-area\" name=\"" + esc(field) + "\" rows=\"8\" placeholder=\"Your proof…\">" + esc(text) + "</textarea>";
      if (entry.rubric && entry.rubric.length) {
        html += "<div class=\"write-rubric\"><p class=\"rubric-title\">Rubric — check what your writing achieved:</p>";
        entry.rubric.forEach(function (rubric, index) {
          html += "<label class=\"quiz-opt\"><input type=\"checkbox\" name=\"rubric_" + esc(field) + "_" + index + "\"" + (checked.indexOf(index) >= 0 ? " checked" : "") + "><span>" + esc(rubric) + "</span></label>";
        });
        html += "</div>";
      }
      if (entry.model_html || question.model) {
        html += "<details class=\"write-model\"><summary>Show model proof / solution</summary><div class=\"prose\">" + (entry.model_html || esc(question.model)) + "</div></details>";
      }
    }
    html += hintsHTML(entry.hints);
    if (hasResult) html += "<p class=\"quiz-feedback " + (result.correct ? "ok" : "bad") + "\">" + feedbackHTML(question, result) + "</p>";
    return html + "</fieldset>";
  }

  function questionFieldName(fieldset) {
    if (fieldset.dataset.questionName) return fieldset.dataset.questionName;
    var field = fieldset.querySelector("[name^='q_']");
    return field ? field.name.slice(2) : "";
  }

  function fieldsetFor(form, name) {
    return Array.prototype.find.call(form.querySelectorAll("fieldset.quiz-q"), function (fieldset) {
      return questionFieldName(fieldset) === name;
    });
  }

  function patchQuestion(fieldset, question, result) {
    if (!fieldset) return;
    fieldset.classList.remove("ok", "bad");
    if (result.correct !== null && result.correct !== undefined) fieldset.classList.add(result.correct ? "ok" : "bad");
    Array.prototype.forEach.call(fieldset.children, function (child) {
      if (child.classList && child.classList.contains("quiz-feedback")) child.remove();
    });
    var feedback = document.createElement("p");
    feedback.className = "quiz-feedback " + (result.correct ? "ok" : "bad");
    feedback.innerHTML = feedbackHTML(question, result);
    fieldset.appendChild(feedback);
  }

  function patchScore(section, score, total, label) {
    if (!section) return;
    var form = section.querySelector("form");
    var scoreElement = section.querySelector(".quiz-score");
    if (!scoreElement) {
      scoreElement = document.createElement("p");
      scoreElement.className = "quiz-score";
      if (form && form.parentNode === section) section.insertBefore(scoreElement, form);
      else section.appendChild(scoreElement);
    }
    scoreElement.innerHTML = (label || "Score") + ": <strong>" + score + "/" + total + "</strong>";
  }

  function streak() {
    var dates = {};
    Object.keys(state.completions).forEach(function (key) {
      var value = state.completions[key];
      if (typeof value === "string" && value.length >= 10) dates[value.slice(0, 10)] = true;
    });
    var cursor = new Date();
    var count = 0;
    while (dates[cursor.getFullYear() + "-" + String(cursor.getMonth() + 1).padStart(2, "0") + "-" + String(cursor.getDate()).padStart(2, "0")]) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function renderDashboard() {
    var lessons = flatLessons();
    var completed = lessons.filter(function (item) { return isComplete(item.module.id, item.lesson.slug); }).length;
    var percent = lessons.length ? Math.round(100 * completed / lessons.length) : 0;
    var resume = lessons.find(function (item) { return !isComplete(item.module.id, item.lesson.slug); });
    var due = dueReviewItems().length;
    var html = "<section class=\"hero\"><h1>Learn to reason. Learn to engineer systems.</h1>";
    html += "<p class=\"hero-sub\">Recognise and analyse arguments, distinguish deduction from induction, evaluate evidence, understand fallacies, and formalise claims — then apply those skills from stakeholder needs through requirements, architecture, verification, and validation.</p>";
    if (resume) html += "<a class=\"btn btn-primary\" href=\"" + lessonUrl(resume.module.id, resume.lesson.slug) + "\">Resume — " + esc(resume.lesson.title) + " →</a>";
    else html += "<p class=\"hero-sub\"><strong>All lessons complete.</strong> Your work is ready to export.</p>";
    if (due) html += "<a class=\"btn btn-review\" href=\"" + pageUrl("review") + "\">↻ Review: " + due + " question" + (due === 1 ? "" : "s") + " due</a>";
    html += "<div class=\"overall\"><div class=\"progress\"><div class=\"progress-fill\" style=\"width: " + percent + "%\"></div></div><p class=\"overall-text\">" + completed + " of " + lessons.length + " lessons complete (" + percent + "%)";
    if (streak()) html += "<span class=\"streak\">🔥 " + streak() + "-day streak</span>";
    html += "</p></div></section>";
    TRACKS.forEach(function (track) {
      var modules = (DATA.modules || []).filter(function (module) { return module.track === track[0]; });
      if (!modules.length) return;
      html += "<section class=\"track\" id=\"" + track[0] + "\"><div class=\"track-head\"><h2>" + esc(track[1]) + "</h2><span>" + modules.length + " module" + (modules.length === 1 ? "" : "s") + "</span></div>";
      modules.forEach(function (module) {
        var doneCount = module.lessons.filter(function (lesson) { return isComplete(module.id, lesson.slug); }).length;
        var modulePercent = module.lessons.length ? Math.round(100 * doneCount / module.lessons.length) : 0;
        html += "<section class=\"module-card\"><div class=\"module-head\"><span class=\"module-order\">Module " + module.order + "</span><h3>" + esc(module.title) + "</h3><span class=\"module-count\">" + doneCount + "/" + module.lessons.length + " lessons</span></div><p class=\"module-blurb\">" + esc(module.blurb) + "</p><div class=\"progress slim\"><div class=\"progress-fill\" style=\"width: " + modulePercent + "%\"></div></div><ul class=\"lesson-list\">";
        module.lessons.forEach(function (lesson) {
          var done = isComplete(module.id, lesson.slug);
          var best = bestAttempt(module.id, lesson.slug);
          html += "<li><a class=\"lesson-link" + (done ? " done" : "") + "\" href=\"" + lessonUrl(module.id, lesson.slug) + "\"><span class=\"status\" aria-hidden=\"true\">" + (done ? "✓" : "○") + "</span><span class=\"lesson-title\">" + esc(lesson.title) + "</span>";
          if (best) html += "<span class=\"lesson-quiz\" title=\"best quiz score\">★ " + best.score + "/" + best.total + "</span>";
          html += "</a></li>";
        });
        html += "</ul></section>";
      });
      html += "</section>";
    });
    document.querySelector("main").innerHTML = html;
  }

  function reviewEntries() {
    var entries = [];
    dueReviewItems().forEach(function (item) {
      var module = moduleById(item.moduleId);
      if (!module) return;
      var lessonInfo = lessonByKey(keyFor(item.moduleId, item.lessonId));
      var entry = {
        name: item.moduleId + "--" + item.lessonId + "--" + item.qid,
        moduleId: item.moduleId,
        lessonId: item.lessonId,
        item: item,
        lessonTitle: lessonInfo ? lessonInfo.lesson.title : item.qid
      };
      if (item.qid.indexOf("gloss:") === 0) {
        var termName = item.qid.slice(6);
        var term = (DATA.glossaries[item.moduleId] || []).find(function (candidate) { return candidate.term === termName; });
        if (!term) return;
        entry.q = {type: "write", prompt: "Recall: " + termName, explanation: "Write it from memory, then compare and grade yourself."};
        entry.model_html = term.statement_html || esc(term.statement);
        entry.rubric = ["Recalled the statement", "Can give an example or a proof sketch"];
        entry.lessonTitle = termName;
      } else {
        var quiz = DATA.quizzes[keyFor(item.moduleId, item.lessonId)];
        var question = quiz && (quiz.questions || []).find(function (candidate) { return candidate.id === item.qid; });
        if (!question) {
          var exercises = DATA.exercises[keyFor(item.moduleId, item.lessonId)];
          question = exercises && (exercises.exercises || []).find(function (candidate) { return candidate.id === item.qid; });
        }
        if (!question || !lessonInfo) return;
        entry.q = question;
        entry.rubric = question.rubric || [];
        entry.hints = question.hints || [];
        entry.model_html = question.model_html || (question.model ? esc(question.model) : "");
      }
      entries.push(entry);
    });
    return entries;
  }

  function renderReview(entries, results, summary) {
    entries = entries || reviewEntries();
    currentReview = entries;
    var html = "<article class=\"lesson\"><nav class=\"crumbs\"><a href=\"" + PAGE.root + "index.html\">Dashboard</a><span class=\"sep\">/</span>Review</nav><header class=\"lesson-head\"><h1>Review — spaced repetition</h1>";
    if (results) {
      var score = results.filter(function (result) { return result.correct === true; }).length;
      html += "<p class=\"quiz-score\">This session: <strong>" + score + "/" + entries.length + "</strong> correct.</p>";
      if (summary && summary.length) {
        html += "<ul class=\"review-summary\">" + summary.map(function (item) {
          return "<li>" + esc(item.lesson) + " — " + (item.correct ? "✓ correct, next due " + esc(item.due) : "✗ missed, due again today") + "</li>";
        }).join("") + "</ul>";
      }
      html += "<p><a class=\"btn\" href=\"" + pageUrl("review") + "\">Review again</a> <a class=\"btn\" href=\"" + PAGE.root + "index.html\">Back to dashboard</a></p>";
    } else if (entries.length) {
      html += "<p class=\"hero-sub\">" + entries.length + " question" + (entries.length === 1 ? "" : "s") + " due. Correct answers come back on a growing interval; misses come back today.</p>";
    } else {
      html += "<p class=\"hero-sub\">Nothing due right now. Miss a quiz question and it lands here on a schedule — that is the whole mechanism: spaced repetition over your own mistakes.</p><p><a class=\"btn\" href=\"" + PAGE.root + "index.html\">Back to dashboard</a></p>";
    }
    html += "</header>";
    if (entries.length) {
      html += "<form method=\"post\" action=\"index.html\" data-static-action=\"/review\" class=\"quiz-form\">";
      entries.forEach(function (entry, index) {
        var result = results && results[index];
        html += questionHTML(entry, result ? result.raw : (entry.saved && entry.saved.text), result, index + 1);
      });
      html += "<button class=\"btn btn-primary\" type=\"submit\">Submit review</button></form>";
    }
    html += "</article>";
    document.querySelector("main").innerHTML = html;
    if (window.LogicTutorOrdering) window.LogicTutorOrdering.init();
    renderMath();
  }

  function snippet(text, query) {
    var lower = text.toLowerCase();
    var position = lower.indexOf(query.toLowerCase());
    if (position < 0) position = 0;
    var start = Math.max(0, position - 50);
    var raw = text.slice(start, start + 180);
    var escaped = esc(raw);
    var escapedQuery = esc(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      escaped = escaped.replace(new RegExp(escapedQuery, "ig"), function (match) { return "<mark>" + match + "</mark>"; });
    } catch (error) { /* Keep the escaped snippet if a query is unusual. */ }
    return (start > 0 ? "…" : "") + escaped + (start + 180 < text.length ? "…" : "");
  }

  function renderSearch() {
    var query = new URLSearchParams(window.location.search).get("q") || "";
    query = query.trim();
    var searchInput = document.querySelector(".search-form input[name='q']");
    if (searchInput) searchInput.value = query;
    var html = "<section class=\"hero\"><h1>Search</h1>";
    if (query) {
      var lessonMatches = flatLessons().filter(function (item) {
        return (item.lesson.title + " " + item.lesson.summary + " " + item.lesson.body_md).toLowerCase().indexOf(query.toLowerCase()) >= 0;
      });
      var noteMatches = Object.keys(state.notes).filter(function (key) {
        return noteFor.apply(null, [splitKey(key).moduleId, splitKey(key).lessonId]).body.toLowerCase().indexOf(query.toLowerCase()) >= 0;
      });
      html += "<p class=\"hero-sub\">" + lessonMatches.length + " lesson" + (lessonMatches.length === 1 ? "" : "s") + " and " + noteMatches.length + " note" + (noteMatches.length === 1 ? "" : "s") + " matching “" + esc(query) + "”.</p></section>";
      lessonMatches.forEach(function (item) {
        html += "<section class=\"module-card\"><div class=\"module-head\"><span class=\"module-order\">" + esc(item.module.title) + "</span><h2><a href=\"" + lessonUrl(item.module.id, item.lesson.slug) + "\">" + esc(item.lesson.title) + "</a></h2></div><p class=\"snippet\">" + snippet(item.lesson.body_md, query) + "</p></section>";
      });
      noteMatches.forEach(function (key) {
        var ids = splitKey(key);
        var info = lessonByKey(key);
        var note = noteFor(ids.moduleId, ids.lessonId);
        html += "<section class=\"module-card\"><div class=\"module-head\"><span class=\"module-order\">Your note</span><h2><a href=\"" + lessonUrl(ids.moduleId, ids.lessonId) + "#notes\">" + esc(info ? info.lesson.title : key) + "</a></h2></div><p class=\"snippet\">" + snippet(note.body, query) + "</p></section>";
      });
      if (!lessonMatches.length && !noteMatches.length) html += "<p class=\"hero-sub\">Nothing found. Try fewer or different words.</p>";
    } else {
      html += "<p class=\"hero-sub\">Search the " + flatLessons().length + " lessons and your private notes.</p></section>";
    }
    document.querySelector("main").innerHTML = html;
  }

  function markdownCell(value) {
    return String(value === undefined || value === null ? "" : value).replace(/\|/g, "\\|").replace(/\n/g, " ");
  }

  function worksheetMarkdown(info, saved) {
    var worksheet = DATA.worksheets[keyFor(info.module.id, info.lesson.slug)];
    if (!worksheet) return [];
    var lines = ["## " + (worksheet.title || "Worksheet"), "", "*Module: " + info.module.title + " · Lesson: " + info.lesson.title + "*", ""];
    (worksheet.fields || []).forEach(function (field) {
      var answer = ((saved.fields || {})[field.id] || "").trim();
      lines.push("### " + field.label, "", answer || "_Not answered._", "");
    });
    (worksheet.tables || []).forEach(function (table) {
      var columns = table.columns || [];
      var rows = (saved.tables || {})[table.id] || table.rows || [];
      lines.push("### " + table.label, "", "| " + columns.join(" | ") + " |", "| " + columns.map(function () { return "---"; }).join(" | ") + " |");
      rows.forEach(function (row) { lines.push("| " + row.map(markdownCell).join(" | ") + " |"); });
      lines.push("");
    });
    return lines;
  }

  function journalMarkdown(info, saved) {
    var journal = DATA.journals[keyFor(info.module.id, info.lesson.slug)];
    if (!journal) return [];
    var fields = saved.fields || saved;
    var lines = ["## " + (journal.title || "AI use journal"), "", "*Module: " + info.module.title + " · Lesson: " + info.lesson.title + "*", ""];
    (journal.fields || []).forEach(function (field) {
      var answer = String(fields[field.id] || "").trim();
      lines.push("### " + field.label, "", answer || "_Not answered._", "");
    });
    return lines;
  }

  function buildExportMarkdown() {
    var lines = ["# Therefore — notes and work export", "", "Generated " + todayISO() + ".", ""];
    var noteKeys = Object.keys(state.notes).sort();
    if (!noteKeys.length) lines.push("_No notes saved yet._", "");
    noteKeys.forEach(function (key) {
      var ids = splitKey(key);
      var info = lessonByKey(key);
      var note = noteFor(ids.moduleId, ids.lessonId);
      lines.push("## " + (info ? info.module.title + " — " + info.lesson.title : key), "", note.body.trim() || "_(empty)_", "", "*Last saved: " + (note.updatedAt || "") + "*", "");
    });
    Object.keys(state.worksheets).sort().forEach(function (key) {
      var info = lessonByKey(key);
      if (!info) return;
      lines = lines.concat(worksheetMarkdown(info, worksheetFor(splitKey(key).moduleId, splitKey(key).lessonId)));
      var saved = state.worksheets[key];
      if (saved && saved.updatedAt) lines.push("*Last saved: " + saved.updatedAt + "*", "");
    });
    Object.keys(state.journals).sort().forEach(function (key) {
      var info = lessonByKey(key);
      if (!info) return;
      var ids = splitKey(key);
      lines = lines.concat(journalMarkdown(info, journalFor(ids.moduleId, ids.lessonId)));
      var saved = state.journals[key];
      if (saved && saved.updatedAt) lines.push("*Last saved: " + saved.updatedAt + "*", "");
    });
    return lines.join("\n");
  }

  function renderExport() {
    var markdown = buildExportMarkdown();
    var preview = document.getElementById("export-preview");
    if (preview) preview.textContent = markdown;
    var status = document.getElementById("export-status");
    if (status) status.textContent = "Preview is generated locally from this browser's saved work.";
  }

  function downloadExport() {
    var blob = new Blob([buildExportMarkdown()], {type: "text/markdown;charset=utf-8"});
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "logictutor-notes.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    var status = document.getElementById("export-status");
    if (status) status.textContent = "Markdown download started.";
  }

  function computeSchedule(tasks) {
    var byId = {};
    tasks.forEach(function (task) { byId[task.id] = task; });
    var starts = {};
    var finishes = {};
    var visiting = {};
    function visit(id) {
      if (finishes[id] !== undefined) return;
      if (visiting[id]) throw new Error("Task dependencies contain a cycle");
      var task = byId[id];
      if (!task) throw new Error("Unknown task dependency");
      visiting[id] = true;
      (task.depends_on || []).forEach(function (dependency) { visit(dependency); });
      var start = (task.depends_on || []).reduce(function (latest, dependency) { return Math.max(latest, finishes[dependency]); }, 0);
      var duration = Number(task.duration);
      if (!Number.isFinite(duration) || duration < 0) throw new Error("Task durations cannot be negative");
      starts[id] = start;
      finishes[id] = start + duration;
      visiting[id] = false;
    }
    tasks.forEach(function (task) { visit(task.id); });
    var duration = Object.keys(finishes).reduce(function (latest, id) { return Math.max(latest, finishes[id]); }, 0);
    var path = [];
    var ids = Object.keys(byId);
    if (ids.length) {
      var current = ids.reduce(function (best, id) { return finishes[id] > finishes[best] ? id : best; }, ids[0]);
      while (true) {
        path.push(current);
        var dependencies = byId[current].depends_on || [];
        if (!dependencies.length) break;
        current = dependencies.reduce(function (best, id) { return finishes[id] > finishes[best] ? id : best; }, dependencies[0]);
      }
      path.reverse();
    }
    return {
      rows: tasks.map(function (task) { return Object.assign({}, task, {start: starts[task.id], finish: finishes[task.id], critical: path.indexOf(task.id) >= 0}); }),
      duration: duration,
      criticalPath: path.map(function (id) { return byId[id].name; })
    };
  }

  function formatNumber(value) {
    return String(Math.round(Number(value) * 100) / 100);
  }

  function planningTasks(moduleId, lessonId) {
    var planning = DATA.planning[keyFor(moduleId, lessonId)];
    if (!planning) return [];
    var saved = state.planning[keyFor(moduleId, lessonId)] || {durations: {}};
    return (planning.tasks || []).map(function (task) {
      return Object.assign({}, task, {duration: (saved.durations || {})[task.id] === undefined ? task.duration : saved.durations[task.id]});
    });
  }

  function updatePlanning(section, tasks, message) {
    if (!section) return;
    var schedule;
    try { schedule = computeSchedule(tasks); }
    catch (error) { notify(section, error.message, true); return; }
    schedule.rows.forEach(function (row) {
      var input = section.querySelector("input[name='duration_" + row.id + "']");
      if (!input) return;
      input.value = formatNumber(row.duration);
      var tableRow = input.closest("tr");
      var cells = tableRow.querySelectorAll("td");
      if (cells.length >= 6) {
        cells[3].textContent = formatNumber(row.start);
        cells[4].textContent = formatNumber(row.finish);
        cells[5].innerHTML = row.critical ? "<span class=\"badge badge-done\">critical</span>" : "";
      }
    });
    var project = section.querySelector("form > p:last-of-type");
    if (project) project.innerHTML = "<strong>Project duration:</strong> " + formatNumber(schedule.duration) + " · <strong>Critical path:</strong> " + esc(schedule.criticalPath.join(" → "));
    var oldMessage = section.querySelector(".planning-message");
    if (oldMessage) oldMessage.remove();
    if (message) {
      var feedback = document.createElement("p");
      feedback.className = "quiz-feedback ok planning-message";
      feedback.textContent = message;
      var form = section.querySelector("form");
      section.insertBefore(feedback, form);
    }
  }

  function applyPlanningState() {
    var section = document.getElementById("planning-lab");
    if (!section || !PAGE.moduleId) return;
    updatePlanning(section, planningTasks(PAGE.moduleId, PAGE.slug), "");
  }

  function applyWorksheetState(moduleId, lessonId) {
    var worksheet = DATA.worksheets[keyFor(moduleId, lessonId)];
    var section = document.getElementById("worksheet");
    if (!worksheet || !section) return;
    var saved = worksheetFor(moduleId, lessonId);
    (worksheet.fields || []).forEach(function (field) {
      var input = section.querySelector("[name='field_" + field.id + "']");
      if (input) input.value = (saved.fields || {})[field.id] || "";
    });
    (worksheet.tables || []).forEach(function (table) {
      var rows = (saved.tables || {})[table.id] || table.rows || [];
      if (window.LogicTutorWorksheets) window.LogicTutorWorksheets.setRows(table.id, rows);
    });
  }

  function applyJournalState(moduleId, lessonId) {
    var journal = DATA.journals[keyFor(moduleId, lessonId)];
    var section = document.getElementById("journal");
    if (!journal || !section) return;
    var saved = journalFor(moduleId, lessonId).fields || {};
    (journal.fields || []).forEach(function (field) {
      var input = section.querySelector("[name='journal_" + field.id + "']");
      if (input) input.value = saved[field.id] || "";
    });
  }

  function applyLabProgress(moduleId, lessonId) {
    var scenarios = (DATA.labs || []).filter(function (scenario) { return scenario.module_id === moduleId && scenario.lesson_slug === lessonId; });
    var progress = labProgress(moduleId, lessonId, scenarios.map(function (scenario) { return scenario.id; }));
    scenarios.forEach(function (scenario) {
      var form = Array.prototype.find.call(document.querySelectorAll("form[data-static-action]"), function (candidate) {
        return candidate.dataset.staticAction === "/learn/" + moduleId + "/" + lessonId + "/lab/" + scenario.id;
      });
      if (!form) return;
      var card = form.closest(".lab-card");
      var stateForScenario = progress[scenario.id];
      card.classList.toggle("lab-solved", stateForScenario.solved);
      var head = card.querySelector(".lab-card-head");
      var badge = head && head.querySelector(".badge-done");
      if (stateForScenario.solved && head && !badge) head.insertAdjacentHTML("beforeend", "<span class=\"badge badge-done\">solved ✓</span>");
      var old = card.querySelector(".saved-lab-progress");
      if (old) old.remove();
      if (stateForScenario.attempts && !form.querySelector(".quiz-feedback")) {
        var saved = document.createElement("p");
        saved.className = "quiz-intro saved-lab-progress";
        saved.textContent = "Saved locally: " + stateForScenario.attempts + " attempt" + (stateForScenario.attempts === 1 ? "" : "s") + ".";
        form.parentNode.insertBefore(saved, form);
      }
    });
  }

  function completionControls(moduleId, lessonId) {
    var done = isComplete(moduleId, lessonId);
    var next = PAGE.next ? lessonByKey(keyFor(PAGE.next.moduleId, PAGE.next.slug)) : null;
    var action = "/learn/" + moduleId + "/" + lessonId + "/complete";
    var html = "";
    if (done && next) html += "<a class=\"btn btn-primary\" href=\"" + lessonUrl(next.module.id, next.lesson.slug) + "\">Next: " + esc(next.lesson.title) + " →</a>";
    html += "<form method=\"post\" action=\"index.html\" data-static-action=\"" + action + "\"><input type=\"hidden\" name=\"completed\" value=\"" + (done ? "false" : "true") + "\"><button type=\"submit\" class=\"btn" + (done ? " btn-link" : "") + "\">" + (done ? "mark as not completed" : "Mark complete") + "</button></form>";
    if (!done && next) html += "<form method=\"post\" action=\"index.html\" data-static-action=\"" + action + "\"><input type=\"hidden\" name=\"completed\" value=\"true\"><input type=\"hidden\" name=\"goto\" value=\"next\"><button type=\"submit\" class=\"btn btn-primary\">Complete &amp; continue</button></form>";
    return html;
  }

  function applyCompletionState(moduleId, lessonId) {
    var actions = document.querySelector(".lesson-actions");
    if (actions) actions.innerHTML = completionControls(moduleId, lessonId);
    if (isComplete(moduleId, lessonId)) {
      var meta = document.querySelector(".lesson-meta");
      if (meta && !meta.querySelector(".badge-done")) meta.insertAdjacentHTML("beforeend", " <span class=\"badge badge-done\">completed ✓</span>");
    }
  }

  function applyExerciseSaved(moduleId, lessonId, entries) {
    var attempts = state.exerciseAttempts[keyFor(moduleId, lessonId)] || {};
    (entries || []).forEach(function (entry) {
      if (!entry.q || entry.q.type !== "write") return;
      var saved = attempts[entry.q.id];
      if (!saved) return;
      var fieldset = fieldsetFor(document, entry.name || entry.q.id);
      if (!fieldset) return;
      var textarea = fieldset.querySelector("textarea[name='q_" + (entry.name || entry.q.id) + "']");
      if (textarea) textarea.value = saved.text || "";
      (saved.rubricChecked || []).forEach(function (index) {
        var box = fieldset.querySelector("[name='rubric_q_" + (entry.name || entry.q.id) + "_" + index + "']");
        if (box) box.checked = true;
      });
    });
  }

  function applyLessonState() {
    var moduleId = PAGE.moduleId;
    var lessonId = PAGE.slug;
    if (!moduleId || !lessonId) return;
    var note = noteFor(moduleId, lessonId);
    var notes = document.querySelector(".notes textarea[name='body']");
    if (notes) notes.value = note.body || "";
    applyJournalState(moduleId, lessonId);
    applyWorksheetState(moduleId, lessonId);
    applyPlanningState();
    applyLabProgress(moduleId, lessonId);
    applyCompletionState(moduleId, lessonId);
  }

  function applyOralState() {
    var terms = DATA.orals || [];
    var cards = document.querySelectorAll("form > .module-card");
    terms.forEach(function (term, index) {
      var card = cards[index];
      if (!card) return;
      var passed = 0;
      (term.prompts || []).forEach(function (prompt) {
        var box = card.querySelector("[name='check_" + prompt.id + "']");
        if (box) {
          box.checked = Boolean(state.oral[prompt.id]);
          if (box.checked) passed += 1;
        }
      });
      var label = card.querySelector(".module-order");
      if (label) label.textContent = "Term " + term.term + " · " + passed + "/" + (term.prompts || []).length + " passed";
    });
  }

  function submitQuiz(form, moduleId, lessonId) {
    var quiz = DATA.quizzes[keyFor(moduleId, lessonId)];
    if (!quiz) return;
    var results = (quiz.questions || []).map(function (question) { return gradeQuestion(question, form, question.id); });
    var score = results.filter(function (result) { return result.correct === true; }).length;
    recordAttempt(moduleId, lessonId, score, results.length);
    results.forEach(function (result, index) {
      var question = quiz.questions[index];
      patchQuestion(fieldsetFor(form, question.id), question, result);
      if (result.correct !== true) recordReview(moduleId, lessonId, question.id, false, false);
    });
    saveState();
    var section = form.closest(".quiz");
    patchScore(section, score, results.length, "Score");
    var best = bestAttempt(moduleId, lessonId);
    var scoreElement = section && section.querySelector(".quiz-score");
    if (scoreElement && best) scoreElement.innerHTML += " · best: " + best.score + "/" + best.total;
    var button = form.querySelector("button[type='submit']");
    if (button) button.textContent = "Try again";
  }

  function submitLab(form, moduleId, lessonId, scenarioId) {
    var scenario = (DATA.labs || []).find(function (candidate) { return candidate.id === scenarioId && candidate.module_id === moduleId && candidate.lesson_slug === lessonId; });
    if (!scenario) return;
    var result = gradeQuestion(scenario, form, scenario.id);
    recordLab(moduleId, lessonId, scenarioId, result.correct === true);
    saveState();
    patchQuestion(fieldsetFor(form, scenario.id), scenario, result);
    var card = form.closest(".lab-card");
    var progress = labProgress(moduleId, lessonId, [scenarioId])[scenarioId];
    card.classList.remove("lab-solved", "lab-missed");
    card.classList.add(result.correct ? "lab-solved" : "lab-missed");
    var head = card.querySelector(".lab-card-head");
    var badge = head && head.querySelector(".badge-done");
    if (result.correct && head && !badge) head.insertAdjacentHTML("beforeend", "<span class=\"badge badge-done\">solved ✓</span>");
    if (!result.correct && badge) badge.remove();
    var old = card.querySelector(".saved-lab-progress");
    if (old) old.remove();
    var button = form.querySelector("button[type='submit']");
    if (button) button.textContent = "Try again";
  }

  function submitTruthTable(form, moduleId, lessonId) {
    var table = DATA.truthTables[keyFor(moduleId, lessonId)];
    var section = document.getElementById("truth-table");
    if (!table || !section) return;
    var values = (table.answer || []).map(function (_, index) { var select = section.querySelector("[name='cell_" + index + "']"); return select ? select.value.toUpperCase() : ""; });
    var results = values.map(function (value, index) { return (value === "T" || value === "F") && value === table.answer[index]; });
    var score = results.filter(Boolean).length;
    recordLab(moduleId, lessonId, "truth-table", score === results.length);
    saveState();
    results.forEach(function (correct, index) {
      var select = section.querySelector("[name='cell_" + index + "']");
      if (select) { select.classList.remove("ok", "bad"); select.classList.add(correct ? "ok" : "bad"); }
      var row = select && select.closest("tr");
      if (row && row.cells.length >= 4) row.cells[3].textContent = correct ? "✓" : "×";
    });
    patchScore(section, score, results.length, "Table score");
    var old = section.querySelector(".quiz-feedback");
    if (old) old.remove();
    var feedback = document.createElement("div");
    feedback.className = "quiz-feedback " + (score === results.length ? "ok" : "bad");
    feedback.innerHTML = "<strong>" + (score === results.length ? "Correct table." : "Not quite.") + "</strong> " + esc(table.explanation || "");
    var formParent = form.parentNode;
    formParent.insertBefore(feedback, form.nextSibling);
  }

  function submitMicroscope(form, moduleId, lessonId) {
    var microscope = DATA.microscopes[keyFor(moduleId, lessonId)];
    var section = document.getElementById("ai-microscope");
    if (!microscope || !section) return;
    var results = (microscope.claims || []).map(function (claim) {
      var select = section.querySelector("[name='claim_" + claim.id + "']");
      return select ? select.value === claim.answer : false;
    });
    var score = results.filter(Boolean).length;
    recordLab(moduleId, lessonId, "ai-microscope", score === results.length);
    saveState();
    (microscope.claims || []).forEach(function (claim, index) {
      var fieldset = Array.prototype.filter.call(section.querySelectorAll("fieldset.claim-card"), function (_, i) { return i === index; })[0];
      if (!fieldset) return;
      fieldset.classList.remove("ok", "bad");
      fieldset.classList.add(results[index] ? "ok" : "bad");
      var old = fieldset.querySelector(".quiz-feedback");
      if (old) old.remove();
      var feedback = document.createElement("p");
      feedback.className = "quiz-feedback " + (results[index] ? "ok" : "bad");
      feedback.textContent = (results[index] ? "Correct assessment. " : "Not quite. ") + claim.explanation;
      fieldset.appendChild(feedback);
    });
    patchScore(section, score, results.length, "Claim score");
  }

  function submitCalibration(form, moduleId, lessonId) {
    var calibration = DATA.calibration[keyFor(moduleId, lessonId)];
    var section = document.getElementById("calibration-lab");
    if (!calibration || !section) return;
    var data = new FormData(form);
    var results = (calibration.items || []).map(function (item) {
      var answer = data.get("answer_" + item.id) || "";
      var confidence = data.get("confidence_" + item.id) || "";
      var correct = answer === item.answer;
      var label = "incomplete";
      if (answer && confidence) {
        if (correct && (confidence === "medium" || confidence === "high")) label = "calibrated";
        else if (!correct && confidence === "low") label = "calibrated";
        else if (correct) label = "underconfident";
        else label = "overconfident";
      }
      return {correct: correct, calibration: label};
    });
    var score = results.filter(function (result) { return result.correct; }).length;
    recordLab(moduleId, lessonId, "calibration", score === results.length);
    saveState();
    Array.prototype.forEach.call(section.querySelectorAll("fieldset.claim-card"), function (fieldset, index) {
      var result = results[index];
      if (!result) return;
      var old = fieldset.querySelector(".quiz-feedback");
      if (old) old.remove();
      var feedback = document.createElement("p");
      feedback.className = "quiz-feedback " + (result.correct && result.calibration === "calibrated" ? "ok" : "bad");
      feedback.innerHTML = "<strong>" + (result.correct ? "Correct" : "Incorrect") + " · " + esc(result.calibration.charAt(0).toUpperCase() + result.calibration.slice(1)) + ".</strong> " + esc(calibration.items[index].explanation);
      fieldset.appendChild(feedback);
    });
    patchScore(section, score, results.length, "Correct answers");
  }

  function submitPlanning(form, moduleId, lessonId) {
    var planning = DATA.planning[keyFor(moduleId, lessonId)];
    if (!planning) return;
    var data = new FormData(form);
    var durations = {};
    (planning.tasks || []).forEach(function (task) {
      var raw = data.get("duration_" + task.id);
      var value = Number(raw);
      durations[task.id] = raw !== null && String(raw).trim() !== "" && Number.isFinite(value) && value >= 0 ? value : Number(task.duration);
    });
    state.planning[keyFor(moduleId, lessonId)] = {durations: durations, updatedAt: nowISO()};
    saveState();
    updatePlanning(document.getElementById("planning-lab"), planningTasks(moduleId, lessonId), "Plan recalculated and saved.");
  }

  function submitJournal(form, moduleId, lessonId) {
    var journal = DATA.journals[keyFor(moduleId, lessonId)];
    if (!journal) return;
    var data = new FormData(form);
    var fields = {};
    (journal.fields || []).forEach(function (field) { fields[field.id] = String(data.get("journal_" + field.id) || "").trim(); });
    state.journals[keyFor(moduleId, lessonId)] = {fields: fields, updatedAt: nowISO()};
    saveState();
    notify(form, "AI use journal saved locally.");
  }

  function submitNotes(form, moduleId, lessonId) {
    var data = new FormData(form);
    state.notes[keyFor(moduleId, lessonId)] = {body: String(data.get("body") || ""), updatedAt: nowISO()};
    saveState();
    notify(form, "Notes saved locally.");
  }

  function submitWorksheet(form, moduleId, lessonId) {
    var worksheet = DATA.worksheets[keyFor(moduleId, lessonId)];
    var section = document.getElementById("worksheet");
    if (!worksheet || !section) return;
    var data = new FormData(form);
    var fields = {};
    (worksheet.fields || []).forEach(function (field) { fields[field.id] = String(data.get("field_" + field.id) || "").trim(); });
    var tables = {};
    (worksheet.tables || []).forEach(function (table) {
      var fieldset = Array.prototype.find.call(section.querySelectorAll("fieldset.worksheet-table"), function (candidate) { return candidate.dataset.tableId === table.id; });
      var rows = fieldset ? Array.prototype.map.call(fieldset.querySelector("table").tBodies[0].rows, function (row) {
        return Array.prototype.map.call(row.querySelectorAll("input[type='text']"), function (input) { return input.value.trim(); });
      }) : (table.rows || []);
      tables[table.id] = rows;
    });
    state.worksheets[keyFor(moduleId, lessonId)] = {fields: fields, tables: tables, updatedAt: nowISO()};
    saveState();
    notify(form, "Worksheet saved locally.");
  }

  function exerciseEntries(moduleId, lessonId) {
    var exercises = DATA.exercises[keyFor(moduleId, lessonId)];
    return exercises ? (exercises.exercises || []).map(function (question) {
      return {q: question, name: question.id, moduleId: moduleId, lessonId: lessonId, rubric: question.rubric, hints: question.hints, model_html: question.model_html};
    }) : [];
  }

  function setEntries(setId) {
    var problemset = (DATA.problemsets || []).find(function (candidate) { return candidate.id === setId; });
    if (!problemset) return [];
    var entries = [];
    (problemset.items || []).forEach(function (item) {
      var exercises = DATA.exercises[keyFor(item.module, item.lesson)];
      if (!exercises) return;
      var wanted = item.exercises || "all";
      (exercises.exercises || []).filter(function (question) { return wanted === "all" || (wanted || []).indexOf(question.id) >= 0; }).forEach(function (question) {
        entries.push({q: question, name: item.module + "--" + item.lesson + "--" + question.id, moduleId: item.module, lessonId: item.lesson, rubric: question.rubric, hints: problemset.exam ? [] : question.hints, model_html: problemset.exam ? "" : question.model_html});
      });
    });
    return entries;
  }

  function submitExercises(form, moduleId, lessonId, entries) {
    entries = entries || exerciseEntries(moduleId, lessonId);
    var results = [];
    entries.forEach(function (entry) {
      var question = entry.q;
      var name = entry.name || question.id;
      var result = gradeQuestion(question, form, name);
      if (question.type === "write") {
        var data = new FormData(form);
        var rubric = entry.rubric || question.rubric || [];
        var checked = [];
        rubric.forEach(function (_, index) { if (data.has("rubric_q_" + name + "_" + index)) checked.push(index); });
        var saved = {text: String(data.get("q_" + name) || ""), selfGrade: Boolean(rubric.length) && checked.length === rubric.length, rubricChecked: checked};
        state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)] = state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)] || {};
        state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)][question.id] = saved;
        entry.saved = saved;
        result.raw = saved.text;
        result.rubricChecked = checked;
      } else {
        state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)] = state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)] || {};
        state.exerciseAttempts[keyFor(entry.moduleId, entry.lessonId)][question.id] = {kind: question.type, text: "", selfGrade: null, rubricChecked: [], createdAt: nowISO()};
        var submission = readSubmission(form, question, name);
        var blank = submission.value === null || submission.value === "" || (Array.isArray(submission.value) && !submission.value.length);
        if (!result.correct && !blank) recordReview(entry.moduleId, entry.lessonId, question.id, false, false);
      }
      results.push(result);
      patchQuestion(fieldsetFor(form, name), question, result);
    });
    saveState();
    if (PAGE.kind === "set") {
      var structured = results.filter(function (result) { return result.correct !== null; });
      patchScore(form.closest("article"), structured.filter(function (result) { return result.correct; }).length, structured.length, "Structured score");
    }
    notify(form, "Answers and saved work updated locally.");
  }

  function submitReview(form) {
    var entries = currentReview;
    var results = [];
    var summary = [];
    entries.forEach(function (entry) {
      var question = entry.q;
      var name = entry.name;
      var result;
      if (question.type === "write") {
        var data = new FormData(form);
        var rubric = entry.rubric || question.rubric || [];
        var checked = [];
        rubric.forEach(function (_, index) { if (data.has("rubric_q_" + name + "_" + index)) checked.push(index); });
        result = {id: name, correct: rubric.length ? checked.length === rubric.length : true, raw: String(data.get("q_" + name) || ""), correct_answer: "", rubricChecked: checked};
        entry.saved = {text: result.raw, rubricChecked: checked};
      } else result = gradeQuestion(question, form, name);
      recordReview(entry.moduleId, entry.lessonId, entry.item.qid, result.correct === true, false);
      var scheduled = state.review[reviewKey(entry.moduleId, entry.lessonId, entry.item.qid)];
      results.push(result);
      summary.push({lesson: entry.lessonTitle, correct: result.correct === true, due: scheduled.due});
    });
    saveState();
    renderReview(entries, results, summary);
  }

  function handleSubmit(event) {
    var form = event.target;
    var action = form.dataset.staticAction || "";
    if (!action) return;
    event.preventDefault();
    var data = new FormData(form);
    var lessonMatch = action.match(/^\/learn\/([^/]+)\/([^/]+)\/(.+)$/);
    if (lessonMatch) {
      var moduleId = lessonMatch[1];
      var lessonId = lessonMatch[2];
      var activity = lessonMatch[3];
      if (activity === "complete") {
        var complete = data.get("completed") === "true";
        setComplete(moduleId, lessonId, complete);
        if (complete && data.get("goto") === "next" && PAGE.next) window.location.href = lessonUrl(PAGE.next.moduleId, PAGE.next.slug);
        else window.location.href = PAGE.root + "index.html";
      } else if (activity === "quiz") submitQuiz(form, moduleId, lessonId);
      else if (activity === "truth-table") submitTruthTable(form, moduleId, lessonId);
      else if (activity === "ai-microscope") submitMicroscope(form, moduleId, lessonId);
      else if (activity === "calibration") submitCalibration(form, moduleId, lessonId);
      else if (activity === "planning") submitPlanning(form, moduleId, lessonId);
      else if (activity === "journal") submitJournal(form, moduleId, lessonId);
      else if (activity === "notes") submitNotes(form, moduleId, lessonId);
      else if (activity === "worksheet") submitWorksheet(form, moduleId, lessonId);
      else if (activity === "exercises") submitExercises(form, moduleId, lessonId);
      else if (activity.indexOf("lab/") === 0) submitLab(form, moduleId, lessonId, activity.slice(4));
      return;
    }
    if (action === "/review") { submitReview(form); return; }
    if (action === "/orals") {
      var oralData = new FormData(form);
      state.oral = {};
      (DATA.orals || []).forEach(function (term) { (term.prompts || []).forEach(function (prompt) { state.oral[prompt.id] = oralData.has("check_" + prompt.id); }); });
      saveState();
      applyOralState();
      notify(form, "Oral progress saved locally.");
      return;
    }
    var recallMatch = action.match(/^\/recall\/([^/]+)$/);
    if (recallMatch) {
      var outcome = event.submitter && event.submitter.value ? event.submitter.value : data.get("outcome");
      var eid = data.get("eid") || "";
      if (eid) recordReview(recallMatch[1], "", "gloss:" + eid, outcome === "recalled");
      notify(form, "Recall result saved locally.");
      return;
    }
    var setMatch = action.match(/^\/sets\/([^/]+)$/);
    if (setMatch) {
      submitExercises(form, "", "", setEntries(setMatch[1]));
      return;
    }
    notify(form, "This static action is not available.", true);
  }

  document.addEventListener("submit", handleSubmit);
  document.addEventListener("click", function (event) {
    if (event.target.closest("#download-export")) {
      event.preventDefault();
      downloadExport();
    }
    var reset = event.target.closest("#truth-table a[href*='#truth-table']");
    if (reset) {
      event.preventDefault();
      var section = document.getElementById("truth-table");
      section.querySelectorAll("select[name^='cell_']").forEach(function (select) { select.value = ""; select.classList.remove("ok", "bad"); });
      section.querySelectorAll("tbody tr").forEach(function (row) { if (row.cells.length >= 4) row.cells[3].textContent = ""; });
      var score = section.querySelector(".quiz-score");
      if (score) score.remove();
      var feedback = section.querySelector(".quiz-feedback");
      if (feedback) feedback.remove();
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (PAGE.kind === "dashboard") renderDashboard();
    else if (PAGE.kind === "review") renderReview();
    else if (PAGE.kind === "search") renderSearch();
    else if (PAGE.kind === "export") renderExport();
    else if (PAGE.kind === "lesson") applyLessonState();
    else if (PAGE.kind === "exercises") applyExerciseSaved(PAGE.moduleId, PAGE.slug, exerciseEntries(PAGE.moduleId, PAGE.slug));
    else if (PAGE.kind === "set") {
      var entries = setEntries(PAGE.setId);
      entries.forEach(function (entry) { applyExerciseSaved(entry.moduleId, entry.lessonId, [entry]); });
    } else if (PAGE.kind === "orals") applyOralState();
  });

  window.LogicTutorStatic = {
    getState: function () { return state; },
    save: saveState,
    exportMarkdown: buildExportMarkdown,
    gradeQuestion: gradeQuestion
  };
})();
