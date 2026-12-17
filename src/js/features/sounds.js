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

function rowHtml(r, id) {
  const query = r.letters.toLowerCase();
  return (
    `<div class="sound-row" id="${id}" data-q="${esc(query)}">` +
    `<div class="sound-id"><span class="sound-letters">${esc(r.letters)}</span><span class="sound-ipa">${esc(r.ipa)}</span></div>` +
    `<div class="sound-body"><div class="sound-note">${esc(r.uitleg)}</div>` +
    `<div class="sound-words">${r.words.map(wordsHtml).join("")}<button class="play-row" type="button">▶</button></div></div>` +
    `</div>`
  );
}

// The sound of a row as one IPA string, or "" for rows with several sounds
const singleIpa = (ipa) => (/^\/[^/\s,()↔]+\/$/.test(ipa) ? ipa.slice(1, -1) : "");
const plain = (ipa) => ipa.replace(/[ːˈ]/g, "").replace("ɦ", "h");

export function createSounds(ctx, speech, { onChange }) {
  const E = ctx.elements;
  // "letters|sound" -> row (the first one)
  const rowIndex = new Map();
  let openGroup = 0;
  let groupCount = 0;

  function render(groups) {
    const out = groups.map((g, gi) => {
      const id = `group${gi}`;
      const count = g.sections.reduce((n, sec) => n + sec.rows.length, 0);
      const sections = g.sections
        .map(
          (s, si) =>
            `<div class="sound-section">` +
            (s.title ? `<h3 class="sound-section-title">${esc(s.title)}</h3>` : "") +
            (s.note ? `<p class="sound-section-note">${esc(s.note)}</p>` : "") +
            `<div class="sound-card">${s.rows.map((r, ri) => rowHtml(r, `row-${gi}-${si}-${ri}`)).join("")}</div></div>`,
        )
        .join("");
      return `<section class="sound-group" id="${id}"><h2 class="sound-group-title"><button type="button" class="group-toggle" aria-expanded="true" aria-controls="${id}-body"><span class="group-chevron" aria-hidden="true"></span>${esc(g.title)}<span class="group-count">${count}</span></button></h2><div class="sound-group-body" id="${id}-body">${g.intro ? `<p class="sound-group-intro">${esc(g.intro)}</p>` : ""}${sections}</div></section>`;
    });
    rowIndex.clear();
    groups.forEach((g, gi) =>
      g.sections.forEach((sec, si) =>
        sec.rows.forEach((r, ri) => {
          const ipa = singleIpa(r.ipa);
          if (!ipa || /[+↔]/.test(r.letters)) return;
          r.letters.split(",").forEach((l) => {
            const key = `${l.trim().replace(/^-|-$/g, "").toLowerCase()}|${plain(ipa)}`;
            if (!rowIndex.has(key)) rowIndex.set(key, { id: `row-${gi}-${si}-${ri}`, note: r.uitleg });
          });
        }),
      ),
    );
    E.soundPanel.innerHTML = out.join("");
    groupCount = groups.length;
    showOpenGroup();
  }

  // The row of the table for a group of letters and its sound
  const findRow = (letters, ipa) => rowIndex.get(`${letters}|${plain(ipa)}`) || null;

  const groupEls = () => [...E.soundPanel.querySelectorAll(".sound-group")];

  // Only one group is open at a time (-1: all closed)
  function showOpenGroup() {
    groupEls().forEach((g, i) => {
      const open = i === openGroup;
      g.classList.toggle("collapsed", !open);
      g.querySelector(".group-toggle")?.setAttribute("aria-expanded", String(open));
    });
  }

  // The page scrolls by steps (CSS scroll-snap): they are switched off for the jump to the group
  function scrollToGroup(group) {
    const container = document.getElementById("scrollContainer");
    if (!group || !container) return group?.scrollIntoView({ block: "start" });
    container.style.scrollSnapType = "none";
    group.scrollIntoView({ block: "start" });
    // The steps come back after the layout has settled
    requestAnimationFrame(() => requestAnimationFrame(() => (container.style.scrollSnapType = "")));
  }

  function setOpenGroup(index, { scroll = false, save = true } = {}) {
    openGroup = index >= 0 && index < groupCount ? index : -1;
    showOpenGroup();
    if (scroll && openGroup >= 0) scrollToGroup(groupEls()[openGroup]);
    if (save) onChange();
  }

  const apply = (s) => {
    openGroup = Number.isInteger(s.openGroup) ? s.openGroup : 0;
    showOpenGroup();
  };

  function showRow(id) {
    const row = document.getElementById(id);
    if (!row) return;
    const index = groupEls().indexOf(row.closest(".sound-group"));
    if (index >= 0 && index !== openGroup) setOpenGroup(index);
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.classList.remove("flash");
    void row.offsetWidth;
    row.classList.add("flash");
  }

  function updateTexts(t) {
    const set = (el, value) => {
      if (el && value) el.textContent = value;
    };
    set(E.legendText, t.legendText);
    set(E.footerText, t.footerText);
    E.soundPanel.querySelectorAll(".play-row").forEach((b) => {
      b.dataset.playTitle = t.playAllTitle || "";
      const label = b.classList.contains("playing") ? t.stopBtnTitle || "" : t.playAllTitle || "";
      b.title = label;
      b.setAttribute("aria-label", label);
    });
    ctx.loadError = t.loadErrorText;
  }

  async function init() {
    E.soundPanel.addEventListener("click", (e) => {
      const toggle = e.target.closest(".group-toggle");
      if (toggle) {
        const index = groupEls().indexOf(toggle.closest(".sound-group"));
        return setOpenGroup(index === openGroup ? -1 : index, { scroll: index !== openGroup });
      }
      const word = e.target.closest(".word");
      if (word) return speech.playOne(word);
      const play = e.target.closest(".play-row");
      if (play) speech.playRow([...play.parentNode.querySelectorAll(".word")], play);
    });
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

  return { init, apply, updateTexts, findRow, showRow, getOpenGroup: () => openGroup };
}
