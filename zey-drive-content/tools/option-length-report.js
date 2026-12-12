#!/usr/bin/env node
/**
 * Answer-length bias report: how often the correct option is the single longest one.
 * With 4 options and no bias that is about 25 %. A learner who always picks the longest
 * option should not beat chance by much.
 *   node tools/option-length-report.js            # per chapter
 *   node tools/option-length-report.js --list 3.5.13   # list biased questions of these sections
 * A question is "biased" when the correct option is the longest and at least 25 % longer
 * than the next longest (a margin a learner can see).
 */
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
let yaml; for (const p of ["../zey-drive-mobile/node_modules/js-yaml", "../zey-drive-fe/node_modules/js-yaml"]) { try { yaml = require(path.resolve(ROOT, p)); break; } catch (_) {} }
const args = process.argv.slice(2); const list = args[0] === "--list"; const only = list ? args.slice(1) : [];
const per = {};
for (const f of fs.readdirSync(path.join(ROOT, "questions")).filter((f) => f.endsWith(".yaml"))) {
  const sec = f.slice(0, -5), ch = sec.split(".")[0];
  for (const q of yaml.safeLoad(fs.readFileSync(path.join(ROOT, "questions", f), "utf8")) || []) {
    if (q.type !== "SINGLE_CHOICE" || !q.options || q.options.length < 3) continue;
    const lens = q.options.map((o) => ((o.text && o.text.am) || "").length);
    const ci = q.options.findIndex((o) => o.correct);
    const sorted = [...lens].sort((a, b) => b - a);
    const longest = lens[ci] === sorted[0] && sorted[0] > sorted[1];
    const strong = longest && lens[ci] >= 1.25 * sorted[1];
    const s = (per[ch] = per[ch] || { n: 0, longest: 0, strong: 0, rank: [0, 0, 0, 0, 0, 0] });
    s.n++; if (longest) s.longest++; if (strong) s.strong++;
    // length rank of the correct option (0 = longest); ties count as the better rank
    s.rank[lens.filter((l) => l > lens[ci]).length]++;
    if (list && strong && (!only.length || only.includes(sec))) console.log(`${q.code}  correct ${lens[ci]} vs next ${sorted[1]}`);
  }
}
if (!list) {
  console.log("ch   single-choice  correct-is-longest  clearly-longest(>=25%)   rank of correct by length: 1st/2nd/3rd/4th");
  for (const ch of Object.keys(per).sort((a, b) => a - b)) {
    const s = per[ch];
    const r = s.rank.slice(0, 4).map((x) => Math.round((100 * x) / s.n) + "%").join("/");
    console.log(`${ch.padEnd(4)} ${String(s.n).padStart(13)}  ${String(Math.round((100 * s.longest) / s.n)).padStart(17)}%  ${String(Math.round((100 * s.strong) / s.n)).padStart(21)}%   ${r}`);
  }
}
