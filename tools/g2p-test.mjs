// Vergelijkt de regels (src/js/core/g2p.js) met het woordenboek. Gebruik: node tools/g2p-test.mjs [aantal verschillen tonen]
import { readFileSync } from "node:fs";
import { analyze, plainIpa } from "../src/js/core/g2p.js";

const dict = JSON.parse(readFileSync(new URL("../src/data/woordenboek.json", import.meta.url), "utf8"));
const entries = [...Object.entries(dict.a), ...Object.entries(dict.h).map(([w, v]) => [w, v[0]])];
const show = Number(process.argv[2] || 40);
let ok = 0, okStress = 0, total = 0;
const bad = [];
for (const [word, ipa] of entries) {
  const r = analyze(word);
  if (!r) continue;
  total++;
  if (plainIpa(r.ipa) === plainIpa(ipa)) ok++;
  else bad.push([word, ipa, r.ipa]);
  if (r.ipa.replace(/ː/g, "") === ipa.replace(/ː/g, "")) okStress++;
}
console.log(`${total} woorden: klanken kloppen bij ${ok} (${((100 * ok) / total).toFixed(1)}%), met klemtoon bij ${okStress} (${((100 * okStress) / total).toFixed(1)}%)`);
const step = Math.max(1, Math.floor(bad.length / show));
bad.filter((_, i) => i % step === 0).slice(0, show).forEach(([w, a, b]) => console.log(w.padEnd(18), a.padEnd(22), b));
