// The table of the sounds: builds it from src/data/klanken.json, filters it and plays the example words.
import { SOUNDS_URL } from "../core/config.js";

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// [ ] mark the letters of the sound
const toHtml = (display) => esc(display).replace(/\[([^\]]*)\]/g, "<mark>$1</mark>");
const toSpeech = (text) => text.replace(/[[\]·]/g, "");

// "text=spoken" replaces the spoken text
function wordButton(token) {
  const [shown, spoken] = token.split("=");
  return `<button class="word" type="button" data-say="${esc(toSpeech(spoken ?? shown))}">${toHtml(shown)}</button>`;
}

function wordsHtml(token) {
  if (token.includes("/") && !token.includes("=")) {
    const [a, b] = token.split("/");
    return `<span class="pair">${wordButton(a)}<span class="pair-sep">↔</span>${wordButton(b)}</span>`;
  }
  return wordButton(token);
}

function rowHtml(r) {
  const query = [r.letters, r.ipa, r.uitleg, ...r.words.map((t) => toSpeech(t.split("=")[0]))].join(" ").toLowerCase();
  return (
    `<div class="sound-row" data-q="${esc(query)}">` +
    `<div class="sound-id"><span class="sound-letters">${esc(r.letters)}</span><span class="sound-ipa">${esc(r.ipa)}</span></div>` +
    `<div class="sound-body"><div class="sound-note">${esc(r.uitleg)}</div>` +
    `<div class="sound-words">${r.words.map(wordsHtml).join("")}<button class="play-row" type="button">▶</button></div></div>` +
    `</div>`
  );
}

export function createSounds(ctx, speech) {
  const E = ctx.elements;

  function render(groups) {
    const nav = [];
    const out = groups.map((g, gi) => {
      const id = `group${gi}`;
      nav.push(`<a class="group-link" href="#${id}" data-target="${id}">${esc(g.title)}</a>`);
      const sections = g.sections
        .map(
          (s) =>
            `<div class="sound-section">` +
            (s.title ? `<h3 class="sound-section-title">${esc(s.title)}</h3>` : "") +
            (s.note ? `<p class="sound-section-note">${esc(s.note)}</p>` : "") +
            `<div class="sound-card">${s.rows.map(rowHtml).join("")}</div></div>`,
        )
        .join("");
      return `<section class="sound-group" id="${id}"><h2 class="sound-group-title">${esc(g.title)}</h2>${g.intro ? `<p class="sound-group-intro">${esc(g.intro)}</p>` : ""}${sections}</section>`;
    });
    E.groupNav.innerHTML = nav.join("");
    E.soundPanel.innerHTML = out.join("");
  }

  function filter() {
    const q = E.searchInput.value.trim().toLowerCase();
    let any = false;
    E.soundPanel.querySelectorAll(".sound-section").forEach((section) => {
      let shown = 0;
      section.querySelectorAll(".sound-row").forEach((row) => {
        const match = !q || row.dataset.q.includes(q);
        row.hidden = !match;
        if (match) shown++;
      });
      section.hidden = !shown;
      if (shown) any = true;
    });
    E.soundPanel.querySelectorAll(".sound-group").forEach((group) => {
      group.hidden = !group.querySelector(".sound-section:not([hidden])");
    });
    E.groupNav.hidden = Boolean(q);
    E.emptyText.hidden = any;
  }

  function updateTexts(t) {
    if (t.searchPlaceholder) {
      E.searchInput.placeholder = t.searchPlaceholder;
      E.searchInput.setAttribute("aria-label", t.searchPlaceholder);
    }
    const set = (el, value) => {
      if (el && value) el.textContent = value;
    };
    set(E.legendText, t.legendText);
    set(E.emptyText, t.nothingFound);
    set(E.footerText, t.footerText);
    if (t.stopBtnTitle && E.stopBtn) {
      E.stopBtn.title = t.stopBtnTitle;
      E.stopBtn.setAttribute("aria-label", t.stopBtnTitle);
    }
    E.soundPanel.querySelectorAll(".play-row").forEach((b) => {
      b.title = t.playAllTitle || "";
      b.setAttribute("aria-label", t.playAllTitle || "");
    });
    ctx.loadError = t.loadErrorText;
  }

  async function init() {
    E.soundPanel.addEventListener("click", (e) => {
      const word = e.target.closest(".word");
      if (word) return speech.playOne(word);
      const play = e.target.closest(".play-row");
      if (play) speech.playRow([...play.parentNode.querySelectorAll(".word")]);
    });
    E.groupNav.addEventListener("click", (e) => {
      const link = e.target.closest(".group-link");
      if (!link) return;
      e.preventDefault();
      document.getElementById(link.dataset.target)?.scrollIntoView({ block: "start" });
    });
    E.searchInput.addEventListener("input", filter);
    E.searchForm.addEventListener("submit", (e) => e.preventDefault());

    try {
      const res = await fetch(SOUNDS_URL);
      if (!res.ok) throw new Error(`${SOUNDS_URL}: ${res.status}`);
      render((await res.json()).groups);
      updateTexts(ctx.langLoader.getTexts(E.uiLangSelect.value));
    } catch (err) {
      console.warn(err);
      E.emptyText.hidden = false;
      E.emptyText.textContent = ctx.loadError || "Could not load the sound table.";
    }
  }

  return { init, updateTexts };
}
