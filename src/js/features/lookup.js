// Look-up of a word: the pronunciation from the dictionary (checked by hand or automatic) or, if the word is not
// there, from the spelling rules; the letter groups of the word with the matching rows of the table.
import { DICTIONARY_URL } from "../core/config.js";
import { analyze, normalizeWord, plainIpa } from "../core/g2p.js";

const RULE_KEYS = {
  open: "ruleOpen",
  closed: "ruleClosed",
  double: "ruleDouble",
  schwa: "ruleSchwa",
  devoice: "ruleDevoice",
  assimilation: "ruleAssimilation",
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createLookup(ctx, speech, sounds) {
  const E = ctx.elements;
  let texts = {};
  let dictionary = null;
  let loading = null;
  let lastWord = "";

  // The dictionary is loaded once, at the first look-up
  function loadDictionary() {
    if (dictionary) return Promise.resolve(dictionary);
    loading ??= fetch(DICTIONARY_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`${DICTIONARY_URL}: ${res.status}`);
        return res.json();
      })
      .then((data) => (dictionary = data))
      .catch((err) => {
        console.warn(err);
        loading = null;
        return null;
      });
    return loading;
  }

  const slash = (ipa) => `/${ipa}/`;

  function partRow(part) {
    const note = texts[RULE_KEYS[part.rule]];
    const letters = part.text.toLowerCase().replace(/^([bdfgklmnprstz])\1$/, "$1");
    const row = sounds.findRow(letters, part.ipa);
    const li = el("li", "part");
    li.append(el("span", "part-letters", part.text), el("span", "part-arrow", "→"), el("span", "part-ipa", slash(part.ipa)));
    if (note) li.append(el("span", "part-note", note));
    if (row) {
      li.classList.add("has-row");
      li.dataset.row = row.id;
      li.title = texts.toTable || "";
      if (!note && row.note) li.append(el("span", "part-note", row.note));
    }
    return li;
  }

  function render(word, entry) {
    const rules = analyze(word);
    const result = el("div", "result-card");

    const dictIpa = entry?.ipa;
    const ipa = dictIpa ?? rules?.ipa ?? "";
    const exception = Boolean(dictIpa && rules && plainIpa(dictIpa) !== plainIpa(rules.ipa));

    const head = el("div", "result-head");
    const play = el("button", "word result-play", word);
    play.type = "button";
    play.dataset.say = word;
    play.title = texts.playWord || "";
    head.append(play, el("span", "result-ipa", ipa ? slash(ipa) : ""));
    result.append(head);

    const sourceKey = entry?.source === "hand" ? "srcHand" : entry?.source === "auto" ? "srcAuto" : "srcRules";
    const badge = el("div", `result-source source-${entry?.source || "rules"}`, texts[sourceKey] || "");
    result.append(badge);

    if (entry?.tip) result.append(el("p", "result-tip", entry.tip));
    if (!entry) result.append(el("p", "result-note", texts.rulesOnlyNote || ""));
    if (exception) {
      const note = (texts.exceptionNote || "").replace("{dict}", slash(dictIpa)).replace("{rules}", slash(rules.ipa));
      result.append(el("p", "result-note warn", note));
    }

    if (rules) {
      if (!exception) {
      const syl = el("div", "result-syllables");
      syl.append(el("span", "result-label", texts.syllablesTitle || ""));
      rules.syllables.forEach((s, i) => {
        if (i) syl.append(document.createTextNode("·"));
        syl.append(el("span", s.stressed ? "syl stressed" : "syl", s.text));
      });
      result.append(syl);

      const list = el("ol", "parts");
      rules.parts.forEach((p) => list.append(partRow(p)));
      result.append(el("div", "result-label", texts.partsTitle || ""), list);
      }
    }

    E.lookupResult.replaceChildren(result);
  }

  async function lookup() {
    const raw = E.lookupInput.value.trim();
    const word = normalizeWord(raw);
    if (!word) {
      E.lookupResult.replaceChildren(raw ? el("p", "result-note", texts.noLetters || "") : "");
      return;
    }
    lastWord = word;
    const dict = await loadDictionary();
    let entry = null;
    const hand = dict?.h?.[word];
    if (hand) entry = { ipa: hand[0], tip: hand[1], source: "hand" };
    else if (dict?.a?.[word]) entry = { ipa: dict.a[word], source: "auto" };
    render(word, entry);
    if (!dict) E.lookupResult.prepend(el("p", "result-note warn", texts.dictError || ""));
  }

  function updateTexts(t) {
    texts = t;
    if (t.lookupPlaceholder) {
      E.lookupInput.placeholder = t.lookupPlaceholder;
      E.lookupInput.setAttribute("aria-label", t.lookupPlaceholder);
    }
    if (t.lookupBtn) E.lookupBtn.textContent = t.lookupBtn;
    if (lastWord && E.lookupResult.children.length) lookup();
  }

  function init() {
    E.lookupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      lookup();
    });
    // The dictionary is fetched as soon as the person starts typing
    E.lookupInput.addEventListener("focus", loadDictionary, { once: true });
    E.lookupResult.addEventListener("click", (e) => {
      const play = e.target.closest(".result-play");
      if (play) return speech.playOne(play);
      const part = e.target.closest(".part.has-row");
      if (part) sounds.showRow(part.dataset.row);
    });
  }

  return { init, updateTexts };
}
