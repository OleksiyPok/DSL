// Spelling-to-sound rules for Dutch: splits a word into letter groups and syllables and gives the pronunciation.
// The rules are only an approximation: loanwords, names and the stress of many words are not regular.
// The dictionary (src/data/woordenboek.json) is always better for the words it contains.

const VOWEL_LETTERS = "aeiouyäëïöüéèêô";
const isVowel = (c) => Boolean(c) && VOWEL_LETTERS.includes(c);

// Vowel letter groups: [spelling, sound, ends in w]. The longest ones first.
const VOWEL_GROUPS = [
  ["eeuw", "eːu", true],
  ["ieuw", "iu", true],
  ["eeu", "eːu"],
  ["ieu", "iu"],
  ["eau", "oː"],
  ["aai", "aːj"],
  ["ooi", "oːj"],
  ["oei", "uj"],
  ["auw", "ʌu", true],
  ["ouw", "ʌu", true],
  ["aa", "aː"],
  ["ee", "eː"],
  ["oo", "oː"],
  ["uu", "y"],
  ["ie", "i"],
  ["oe", "u"],
  ["eu", "øː"],
  ["ui", "œy"],
  ["ij", "ɛi"],
  ["ei", "ɛi"],
  ["ou", "ʌu"],
  ["au", "ʌu"],
  ["uw", "yu", true],
];

// Consonant letter groups: [spelling, sound]
const CONSONANT_GROUPS = [
  ["schr", "sxr"],
  ["sch", "sx"],
  ["tsj", "tʃ"],
  ["sj", "ʃ"],
  ["ch", "x"],
  ["ng", "ŋ"],
  ["th", "t"],
  ["ph", "f"],
  ["ck", "k"],
  ["qu", "kʋ"],
  ["dt", "t"],
];

const SINGLE = { b: "b", d: "d", f: "f", g: "x", h: "h", j: "j", k: "k", l: "l", m: "m", n: "n", p: "p", q: "k", r: "r", s: "s", t: "t", v: "v", w: "ʋ", x: "ks", z: "z" };
const DOUBLEABLE = "bdfgklmnprstz";
// These always belong to the syllable before them (the vowel before them is short)
const CODA_ONLY = new Set(["ch", "ng", "x"]);
const OBSTRUENT_LIQUID = new Set(["b l", "b r", "d r", "f l", "f r", "g l", "g r", "k l", "k r", "p l", "p r", "t r", "v l", "v r", "k n", "g n", "d w", "t w", "z w"]);

const VOICELESS = { b: "p", d: "t", v: "f", z: "s", ɡ: "k" };
const VOICED = { p: "b", t: "d", k: "ɡ", s: "z", f: "v" };
// Prefixes without stress; the vowel of "ont", "her" and "er" stays full
const PREFIXES = ["be", "ge", "ver", "ont", "her", "er"];
const FULL_PREFIXES = new Set(["ont", "her", "er"]);

function normalizeWord(input) {
  return String(input || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^a-zäëïöüéèêô]/g, "");
}

function tokenize(word) {
  const tokens = [];
  let i = 0;
  while (i < word.length) {
    const rest = word.slice(i);
    let token = null;

    // Vowel letter groups; a group that ends in w is only used when no vowel follows the w
    for (const [spelling, sound, endsInW] of VOWEL_GROUPS) {
      if (!rest.startsWith(spelling)) continue;
      if (endsInW && isVowel(word[i + spelling.length])) continue;
      token = { text: spelling, kind: "V", sound };
      break;
    }

    if (!token && isVowel(word[i])) {
      const c = word[i];
      // y before a vowel at the start of a word is a consonant (yoga)
      if (c === "y" && i === 0 && isVowel(word[i + 1])) token = { text: c, kind: "C", sound: "j" };
      else token = { text: c, kind: "V", sound: null, single: true };
    }

    if (!token) {
      // on-ge-, in-ge-: n and g are separate letters
      const splitNg = rest.startsWith("ng") && word[i + 2] === "e" && /^(on|in|aan|uit)$/.test(word.slice(0, i + 1));
      for (const [spelling, sound] of CONSONANT_GROUPS) {
        if (!rest.startsWith(spelling)) continue;
        if (spelling === "ng" && splitNg) continue;
        token = { text: spelling, kind: "C", sound };
        break;
      }
    }

    if (!token) {
      const c = word[i];
      if (c === "c") token = { text: c, kind: "C", sound: /[eiy]/.test(word[i + 1] || "") ? "s" : "k" };
      else if (SINGLE[c]) {
        if (c === word[i + 1] && DOUBLEABLE.includes(c)) token = { text: c + c, kind: "C", sound: SINGLE[c], doubled: true };
        else token = { text: c, kind: "C", sound: SINGLE[c] };
      }
    }

    if (!token) {
      i++;
      continue;
    }
    token.pos = i;
    token.letter = token.text[0];
    tokens.push(token);
    i += token.text.length;
  }
  return tokens;
}

function isOnset(tokens) {
  return tokens.length === 1 || OBSTRUENT_LIQUID.has(tokens.map((t) => t.text).join(" "));
}

// How many tokens of a consonant cluster between two vowels stay in the first syllable
function splitCluster(cluster) {
  if (!cluster.length) return 0;
  const doubled = cluster.findIndex((t) => t.doubled);
  if (doubled >= 0) return doubled;
  const last = cluster[cluster.length - 1];
  if (CODA_ONLY.has(last.text)) return cluster.length;
  if (cluster.length === 1) return CODA_ONLY.has(last.text) ? 1 : 0;
  for (const len of [3, 2]) {
    if (len <= cluster.length && (len < cluster.length || len === 2) && isOnset(cluster.slice(-len))) return cluster.length - len;
  }
  return cluster.length - 1;
}

function syllabify(tokens) {
  const nuclei = tokens.reduce((list, t, i) => (t.kind === "V" ? [...list, i] : list), []);
  if (!nuclei.length) return null;
  const syllables = [{ onset: tokens.slice(0, nuclei[0]), nucleus: tokens[nuclei[0]], coda: [], closedByDouble: false }];
  for (let n = 1; n < nuclei.length; n++) {
    const cluster = tokens.slice(nuclei[n - 1] + 1, nuclei[n]);
    const keep = splitCluster(cluster);
    const prev = syllables[syllables.length - 1];
    prev.coda = cluster.slice(0, keep);
    prev.closedByDouble = Boolean(cluster[keep]?.doubled);
    syllables.push({ onset: cluster.slice(keep), nucleus: tokens[nuclei[n]], coda: [], closedByDouble: false });
  }
  syllables[syllables.length - 1].coda = tokens.slice(nuclei[nuclei.length - 1] + 1);
  syllables.forEach((s) => {
    s.text = [...s.onset, s.nucleus, ...s.coda].map((t) => t.text).join("");
  });
  // A doubled consonant is written once in each syllable (zel-lig)
  syllables.forEach((s, i) => {
    s.label = s.text;
    if (s.closedByDouble) s.label += syllables[i + 1].onset[0].text[0];
    if (i > 0 && syllables[i - 1].closedByDouble) s.label = s.label.slice(1);
  });
  return syllables;
}

// The prefix of the word (be-, ge-, ver-, ...) if the first syllable is one
function findPrefix(syllables, word) {
  if (syllables.length < 2) return null;
  const first = syllables[0].text;
  return PREFIXES.find((p) => word.startsWith(p) && (first === p || (first.startsWith(p) && !isVowel(first[p.length]) && first.length <= p.length + 1))) || null;
}

function findStress(syllables, prefix) {
  const count = syllables.length;
  if (count < 2) return -1;
  const first = prefix ? 1 : 0;
  const word = syllables.map((s) => s.text).join("");
  if (/(tie|sie)s?$/.test(word) && count >= 3) return count - (/s$/.test(word) ? 3 : 2);
  if (/(teit|eur|ist|iek|ier|aal|aat)$/.test(word) && count > 2) return count - 1;
  // studeren, gestudeerd
  if (count >= 3 && /eren$/.test(word)) return count - 2;
  if (count >= 3 && /eer(d|t|de|den)?$/.test(word)) {
    for (let i = count - 1; i >= first; i--) if (syllables[i].nucleus.text === "ee") return i;
  }
  return first;
}

function vowelSound(syl, stressed) {
  const t = syl.nucleus;
  if (t.sound) return t.sound;
  const closed = syl.coda.length > 0 || syl.closedByDouble;
  switch (t.text) {
    case "a":
    case "ä":
      return closed ? "ɑ" : "aː";
    case "e":
    case "ë":
      if (!stressed) return "ə";
      return closed ? "ɛ" : "eː";
    case "é":
      return "eː";
    case "è":
    case "ê":
      return "ɛː";
    case "i":
    case "ï":
    case "y":
      return closed ? "ɪ" : "i";
    case "o":
    case "ö":
    case "ô":
      return closed ? "ɔ" : "oː";
    case "u":
    case "ü":
      return closed ? "ʏ" : "y";
    default:
      return "";
  }
}

function analyze(input) {
  const word = normalizeWord(input);
  if (!word) return null;
  const tokens = tokenize(word);
  const syllables = syllabify(tokens);
  if (!syllables) return null;
  const prefix = findPrefix(syllables, word);
  const stress = findStress(syllables, prefix);
  const count = syllables.length;

  // -lijk and -ig: the vowel is a schwa
  const lijk = /lijk(e|s|en)?$/.test(word);
  const ig = /ig(e|en|er|s|st|ste)?$/.test(word);
  syllables.forEach((syl, si) => {
    const nextText = syllables[si + 1]?.text || "";
    if (si > 0 && lijk && syl.nucleus.text === "ij" && /^l/.test(syl.text) && (si === count - 1 || /^k/.test(nextText))) syl.nucleus.sound = "ə";
    if (si > 0 && ig && syl.nucleus.text === "i" && (syl.text.endsWith("ig") || (si < count - 1 && /^g/.test(nextText)))) syl.nucleus.sound = "ə";
  });

  // Sounds per syllable
  syllables.forEach((syl, si) => {
    const isPrefix = Boolean(prefix) && si === 0;
    const stressed = si === stress || count === 1 || (isPrefix && FULL_PREFIXES.has(prefix));
    syl.stressed = si === stress;
    syl.vowelRule = null;
    if (syl.nucleus.single && "aeiouy".includes(syl.nucleus.text) && !syl.nucleus.sound) {
      if (syl.nucleus.text === "e" && !stressed) syl.vowelRule = "schwa";
      else syl.vowelRule = syl.coda.length > 0 ? "closed" : syl.closedByDouble ? "double" : "open";
    }
    syl.vowel = vowelSound(syl, stressed);
  });

  const parts = [];
  const push = (token, ipa, rule) => parts.push({ text: token.text, ipa, rule: rule || null, syllable: token.syllable });
  const phones = [];

  syllables.forEach((syl, si) => {
    const next = syllables[si + 1];
    [...syl.onset, syl.nucleus, ...syl.coda].forEach((t) => (t.syllable = si));

    if (syl.stressed) phones.push({ stress: true });

    syl.onset.forEach((t, k) => {
      let ipa = t.sound;
      let rule = t.doubled ? "double" : null;
      // a single s between two vowels is voiced
      if (t.text === "s" && k === 0 && syl.onset.length === 1 && si > 0 && !syllables[si - 1].coda.length && !syllables[si - 1].closedByDouble) ipa = "z";
      // -tie: ts after a vowel, s after a consonant
      if (t.text === "t" && syl.nucleus.text === "ie" && si >= count - 2 && /ties?$/.test(word) && word.length > 4 && k === syl.onset.length - 1) {
        const before = syl.onset[k - 1] || syllables[si - 1]?.coda.slice(-1)[0];
        ipa = !before || before.kind === "V" ? "ts" : "s";
        if (before && before.kind === "C") ipa = "s";
        if (!before) ipa = "ts";
      }
      push(t, ipa, rule);
      phones.push({ ipa, token: t });
    });

    push(syl.nucleus, syl.vowel, syl.vowelRule);
    phones.push({ ipa: syl.vowel, token: syl.nucleus });

    syl.coda.forEach((t, k) => {
      let ipa = t.sound;
      let rule = null;
      if (t.letter === "h" && t.text === "h") ipa = "";
      if (t.text === "sch" && si === count - 1 && /isch$/.test(word)) ipa = "s";
      const isLastInCoda = k === syl.coda.length - 1;
      // Voiced consonants at the end of a syllable become voiceless
      if (VOICELESS[ipa]) {
        const nextOnset = isLastInCoda && next?.onset[0];
        if (nextOnset && (nextOnset.text === "b" || nextOnset.text === "d")) rule = null;
        ipa = VOICELESS[ipa];
        rule = "devoice";
      }
      // Voiceless consonant before b or d becomes voiced (zakdoek)
      if (isLastInCoda && VOICED[ipa] && !(ipa === "t" && k > 0 && syl.coda[k - 1].text === "n") && next && next.onset[0] && ["b", "d", "bb", "dd"].includes(next.onset[0].text)) {
        ipa = VOICED[ipa];
        rule = "assimilation";
      }
      push(t, ipa, rule);
      phones.push({ ipa, token: t });
    });
  });

  // n before k is the ng sound
  for (let i = 0; i < phones.length - 1; i++) {
    const a = phones[i];
    let j = i + 1;
    while (phones[j] && phones[j].stress) j++;
    if (a.ipa === "n" && phones[j]?.ipa && phones[j].ipa[0] === "k") {
      a.ipa = "ŋ";
      const p = parts.find((x) => x.text === a.token.text && x.syllable === a.token.syllable && x.ipa === "n");
      if (p) p.ipa = "ŋ";
    }
  }

  const ipa = phones.map((p) => (p.stress ? "ˈ" : p.ipa)).join("");
  return {
    word,
    ipa,
    syllables: syllables.map((s) => ({ text: s.label, stressed: s.stressed })),
    parts: parts.filter((p) => p.ipa !== ""),
  };
}

// Sounds are compared without stress and length marks
export const plainIpa = (ipa) => String(ipa || "").replace(/[ˈˌːʔ]/g, "").replace(/ɡ/g, "x").replace(/ɣ/g, "x");

export { analyze, normalizeWord };
