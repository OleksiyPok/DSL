// Speech output: the list of voices, the voice and the speed, playing words one by one or a whole row.
import { SPEECH_LANG } from "../core/config.js";

const PAUSE_MS = 350;

export function createSpeech(ctx, { onChange }) {
  const E = ctx.elements;
  const synth = window.speechSynthesis;
  const supported = Boolean(synth) && typeof SpeechSynthesisUtterance !== "undefined";

  let voices = [];
  let preferred = "";
  let runId = 0;
  let activeBtn = null;
  let rowBtn = null;
  let texts = {};

  const langOf = (v) => (v.lang || "").toLowerCase().replace("_", "-");

  // Best voices first: Dutch of the Netherlands, then natural / online ones
  function score(v) {
    const name = v.name.toLowerCase();
    let s = 0;
    if (langOf(v) === "nl-nl") s += 10;
    if (/natural|neural|online|premium|enhanced/.test(name)) s += 4;
    if (/google/.test(name)) s += 2;
    if (v.localService) s += 1;
    return s;
  }

  function showNotice(key) {
    if (!E.notice) return;
    const text = key ? texts[key] : "";
    E.notice.hidden = !text;
    E.notice.textContent = text || "";
  }

  function loadVoices() {
    if (!supported) return;
    const all = synth.getVoices();
    const showAll = E.allVoicesBox.checked;
    voices = all.filter((v) => showAll || langOf(v).startsWith("nl"));
    voices.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));

    E.voiceSelect.replaceChildren(
      ...voices.map((v, i) => {
        const option = document.createElement("option");
        option.value = String(i);
        option.textContent = `${v.name} (${v.lang}${v.localService ? "" : " · online"})`;
        return option;
      }),
    );
    const index = voices.findIndex((v) => v.name === preferred);
    E.voiceSelect.value = String(index >= 0 ? index : 0);
    E.voiceSelect.disabled = !voices.length;
    renderNotice(all.length);
  }

  function renderNotice(total = supported ? synth.getVoices().length : 0) {
    if (!supported) showNotice("noSpeechText");
    else if (voices.length) showNotice("");
    else showNotice(total ? "noVoiceText" : "loadingVoicesText");
  }

  const currentVoice = () => voices[Number(E.voiceSelect.value)];

  /* ---------- Settings ---------- */

  function apply({ voice, rate, allVoices }) {
    preferred = voice || "";
    E.allVoicesBox.checked = Boolean(allVoices);
    E.rateInput.value = String(rate);
    showRate();
    loadVoices();
  }

  const getVoiceName = () => (voices.length ? currentVoice()?.name || preferred : preferred);
  const getRate = () => Number(E.rateInput.value);
  const getAllVoices = () => E.allVoicesBox.checked;

  function showRate() {
    E.rateOutput.textContent = Number(E.rateInput.value).toFixed(1);
  }

  /* ---------- Speaking ---------- */

  function clearActive() {
    activeBtn?.classList.remove("on");
    activeBtn = null;
  }

  function speak(text, btn, done) {
    const u = new SpeechSynthesisUtterance(text);
    const v = currentVoice();
    u.lang = v ? v.lang : SPEECH_LANG;
    if (v) u.voice = v;
    u.rate = getRate();
    const mine = runId;
    u.onstart = () => {
      if (mine !== runId) return;
      clearActive();
      activeBtn = btn;
      btn.classList.add("on");
    };
    u.onend = () => {
      if (activeBtn === btn) clearActive();
      if (done && mine === runId) done();
    };
    u.onerror = () => {
      if (activeBtn === btn) clearActive();
    };
    synth.speak(u);
  }

  function releaseRow() {
    if (!rowBtn) return;
    rowBtn.textContent = "▶";
    rowBtn.classList.remove("playing");
    rowBtn.title = rowBtn.dataset.playTitle || "";
    rowBtn.setAttribute("aria-label", rowBtn.title);
    rowBtn = null;
  }

  function stop() {
    runId++;
    if (supported) synth.cancel();
    clearActive();
    releaseRow();
  }

  function playOne(btn) {
    if (!supported) return;
    stop();
    speak(btn.dataset.say, btn);
  }

  // All the words of a row, one after another
  function playRow(buttons, ctrl) {
    if (!supported) return;
    if (ctrl && ctrl === rowBtn) return stop();
    stop();
    const id = runId;
    if (ctrl) {
      rowBtn = ctrl;
      ctrl.dataset.playTitle = ctrl.title;
      ctrl.textContent = "■";
      ctrl.classList.add("playing");
      ctrl.title = texts.stopBtnTitle || "";
      ctrl.setAttribute("aria-label", ctrl.title);
    }
    (function next(i) {
      if (id !== runId) return;
      if (i >= buttons.length) return releaseRow();
      speak(buttons[i].dataset.say, buttons[i], () => setTimeout(() => next(i + 1), PAUSE_MS));
    })(0);
  }

  function updateTexts(t) {
    texts = t;
    renderNotice();
  }

  function init() {
    E.voiceSelect.addEventListener("change", () => {
      preferred = currentVoice()?.name || preferred;
      onChange();
    });
    E.allVoicesBox.addEventListener("change", () => {
      loadVoices();
      onChange();
    });
    E.rateInput.addEventListener("input", () => {
      showRate();
      onChange();
    });
    if (!supported) {
      E.voiceSelect.disabled = true;
      renderNotice();
      return;
    }
    synth.addEventListener?.("voiceschanged", loadVoices);
    // Some browsers report their voices only after a short delay
    setTimeout(() => {
      if (!voices.length) loadVoices();
    }, 1200);
    loadVoices();
  }

  return { init, apply, updateTexts, getVoiceName, getRate, getAllVoices, playOne, playRow, stop };
}
