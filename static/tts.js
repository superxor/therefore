// Lesson narration via the Web Speech API. The server supplies spoken-form
// plain text at the button's data-url; we chunk it into sentences and speak
// them in order. macOS browsers use the system voices — no network involved.
document.addEventListener("DOMContentLoaded", function () {
  var playBtn = document.getElementById("tts-play");
  if (!playBtn) return;
  var stopBtn = document.getElementById("tts-stop");
  var status = document.getElementById("tts-status");
  var voiceSel = document.getElementById("tts-voice");
  var rateSel = document.getElementById("tts-rate");

  var synth = window.speechSynthesis;
  if (!synth) {
    status.textContent =
      "This browser has no speech synthesis; the narration panel is disabled.";
    playBtn.disabled = true;
    stopBtn.disabled = true;
    return;
  }

  var sentences = [];
  var idx = 0;
  var playing = false;
  var paused = false;

  // --- voice / rate persistence -------------------------------------------
  function restorePrefs() {
    var v = localStorage.getItem("mt-voice");
    var r = localStorage.getItem("mt-rate");
    if (r) rateSel.value = r;
    if (v) {
      for (var i = 0; i < voiceSel.options.length; i++) {
        if (voiceSel.options[i].textContent.indexOf(v) === 0) {
          voiceSel.selectedIndex = i;
          break;
        }
      }
    }
  }
  function fillVoices() {
    var voices = synth.getVoices();
    if (!voices.length) return;
    var saved = localStorage.getItem("mt-voice");
    voiceSel.innerHTML = "";
    voices.forEach(function (voice) {
      var opt = document.createElement("option");
      opt.value = voice.name;
      opt.textContent = voice.name + " (" + voice.lang + ")";
      if (saved === voice.name) opt.selected = true;
      voiceSel.appendChild(opt);
    });
    restorePrefs();
  }
  fillVoices();
  if (typeof synth.addEventListener === "function") {
    synth.addEventListener("voiceschanged", fillVoices);
  }
  voiceSel.addEventListener("change", function () {
    localStorage.setItem("mt-voice", voiceSel.value);
  });
  rateSel.addEventListener("change", function () {
    localStorage.setItem("mt-rate", rateSel.value);
  });

  // --- narration loading ----------------------------------------------------
  function loadSentences() {
    return fetch(playBtn.dataset.url)
      .then(function (r) {
        if (!r.ok) throw new Error("narration " + r.status);
        return r.text();
      })
      .then(function (text) {
        sentences = [];
        text
          .split(/\n\s*\n/)
          .forEach(function (para) {
            para
              .trim()
              .split(/(?<=[.!?])\s+/)
              .forEach(function (s) {
                if (s.trim()) sentences.push(s.trim());
              });
          });
      });
  }

  function setStatus(msg) {
    status.textContent = msg;
  }

  function speakNext() {
    if (!playing) return;
    if (idx >= sentences.length) {
      playing = false;
      playBtn.innerHTML = "&#9654; Narrate this lesson";
      setStatus("Narration finished.");
      return;
    }
    var utter = new SpeechSynthesisUtterance(sentences[idx]);
    var voiceName = voiceSel.value;
    var voices = synth.getVoices();
    for (var i = 0; i < voices.length; i++) {
      if (voices[i].name === voiceName) {
        utter.voice = voices[i];
        break;
      }
    }
    utter.rate = parseFloat(rateSel.value) || 1;
    utter.onend = function () {
      idx += 1;
      speakNext();
    };
    utter.onerror = function () {
      idx += 1;
      speakNext();
    };
    synth.speak(utter);
    setStatus("Narrating sentence " + (idx + 1) + " of " + sentences.length + "…");
  }

  function stopAll() {
    playing = false;
    paused = false;
    synth.cancel();
    idx = 0;
    playBtn.innerHTML = "&#9654; Narrate this lesson";
    setStatus("Stopped.");
  }

  playBtn.addEventListener("click", function () {
    if (playing && !paused) {
      // pause
      synth.pause();
      paused = true;
      playing = true;
      playBtn.innerHTML = "&#9654; Resume";
      setStatus("Paused.");
      return;
    }
    if (paused) {
      synth.resume();
      paused = false;
      playBtn.innerHTML = "&#10073;&#10073; Pause";
      speakNext();
      return;
    }
    // fresh start
    loadSentences().then(function () {
      if (!sentences.length) {
        setStatus("Nothing to narrate.");
        return;
      }
      playing = true;
      paused = false;
      idx = 0;
      playBtn.innerHTML = "&#10073;&#10073; Pause";
      speakNext();
    });
  });

  stopBtn.addEventListener("click", stopAll);

  // stop narration when leaving the page
  window.addEventListener("beforeunload", function () {
    synth.cancel();
  });
});
