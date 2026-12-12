#!/usr/bin/env node
/**
 * Fast offline check of questions/*.yaml against the importer's rules (README "Questions").
 * Safe to run in parallel (no Java, no database). The importer dry run is still the final word.
 *
 *   node tools/validate-questions.js                 # all files
 *   node tools/validate-questions.js 2.8 2.8.5       # only these sections' files (questions/<section>.yaml)
 *
 * Checks: YAML parses; code unique and starts with q-<file section>-; type; topic exists in topics.yaml;
 * sections quoted strings that exist in book/; difficulty 1..3; status; exactly one correct option;
 * 2..maxOptions options (TRUE_FALSE: exactly እውነት, ሀሰት and shuffleOptions false); unique option text
 * (case/space-insensitive); explanation present when published; media keys exist under media/;
 * shuffleOptions false when an option refers to others; no "አንተ"-form markers.
 * js-yaml is taken from the mobile or web app's node_modules.
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
let yaml;
for (const p of ["../zey-drive-mobile/node_modules/js-yaml", "../zey-drive-fe/node_modules/js-yaml"]) {
  try { yaml = require(path.resolve(ROOT, p)); break; } catch (_) {}
}
if (!yaml) { console.error("js-yaml not found (install deps in zey-drive-mobile)"); process.exit(2); }

const settings = fs.readFileSync(path.join(ROOT, "settings.yaml"), "utf8");
const maxOptions = Number((/maxOptions:\s*(\d+)/.exec(settings) || [])[1] || 4);
const topicsTxt = fs.readFileSync(path.join(ROOT, "topics.yaml"), "utf8");
const topics = new Set([...topicsTxt.matchAll(/code:\s*(\S+)/g)].map((m) => m[1]));
const sections = new Set();
for (const ch of fs.readdirSync(path.join(ROOT, "book"))) {
  const dir = path.join(ROOT, "book", ch);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    const m = /^(\d+(?:\.\d+)+)\.md$/.exec(f);
    if (m) sections.add(m[1]);
  }
}
const mediaExists = (k) => fs.existsSync(path.join(ROOT, "media", k));
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
const REFERS = /(ሁሉም\s*መልስ|መልስ\s*የለም|ሁሉም\s*ትክክል|ሀ\s*(እና|ና)\s*ለ|ከላይ\s*ያሉት)/;
// Specific 2nd-person singular markers only ("ይህ" = "this" must not match).
const SECOND_PERSON = /(አንተ|አንቺ|ታደርጋለህ|ትችላለህ|አለብህ|አለብሽ|ይገባሃል|ይኖርብሃል|ፍጥነትህ|ፍጥነትሽ|መኪናህ|ተሽከርካሪህ|ተሽከርካሪሽ|ቀንሰህ|ቀንሺ|እለፍ\b|አቁም\b|ተጠንቀቅ\b)/;

const only = process.argv.slice(2);
const files = fs.readdirSync(path.join(ROOT, "questions")).filter((f) => /\.ya?ml$/.test(f))
  .filter((f) => !only.length || only.includes(f.replace(/\.ya?ml$/, "")));
const codes = new Map();
let errors = 0, warnings = 0, count = 0;
const err = (f, c, msg) => { errors++; console.log(`ERROR questions/${f} :: ${c || "-"} :: ${msg}`); };
const warn = (f, c, msg) => { warnings++; console.log(`WARN  questions/${f} :: ${c || "-"} :: ${msg}`); };

// codes from files outside the filter still count for uniqueness
for (const f of fs.readdirSync(path.join(ROOT, "questions")).filter((f) => /\.ya?ml$/.test(f))) {
  if (files.includes(f)) continue;
  const txt = fs.readFileSync(path.join(ROOT, "questions", f), "utf8");
  for (const m of txt.matchAll(/^-\s+code:\s*(\S+)/gm)) codes.set(m[1], f);
}

for (const f of files) {
  const sec = f.replace(/\.ya?ml$/, "");
  let list;
  try { list = yaml.safeLoad(fs.readFileSync(path.join(ROOT, "questions", f), "utf8")); }
  catch (e) { err(f, null, "YAML: " + String(e.message).split("\n")[0]); continue; }
  if (!Array.isArray(list)) { err(f, null, "file must be a list"); continue; }
  const raw = fs.readFileSync(path.join(ROOT, "questions", f), "utf8");
  for (const q of list) {
    count++;
    const c = q && q.code;
    if (!c) { err(f, null, "missing code"); continue; }
    if (codes.has(c)) err(f, c, `duplicate code (also in ${codes.get(c)})`);
    codes.set(c, f);
    if (!c.startsWith(`q-${sec}-`)) warn(f, c, `code should start with q-${sec}-`);
    if (!["SINGLE_CHOICE", "TRUE_FALSE"].includes(q.type)) err(f, c, `type ${q.type}`);
    if (!topics.has(q.topic)) err(f, c, `topic ${q.topic} not in topics.yaml`);
    if (!Array.isArray(q.sections) || !q.sections.length) err(f, c, "sections missing");
    else for (const s of q.sections) {
      if (typeof s !== "string") err(f, c, `section ${s} must be a quoted string`);
      else if (!sections.has(s)) err(f, c, `section ${s} does not exist`);
    }
    if (q.sections && q.sections[0] !== sec) warn(f, c, `first section ${q.sections && q.sections[0]} differs from file ${sec}`);
    if (!(q.difficulty >= 1 && q.difficulty <= 3)) err(f, c, `difficulty ${q.difficulty}`);
    if (!["draft", "in_review", "published"].includes(q.status)) err(f, c, `status ${q.status}`);
    if (!q.text || !q.text.am) err(f, c, "text.am missing");
    if (q.media && !mediaExists(q.media)) err(f, c, `media ${q.media} not found`);
    if (!/fact:\d/.test(q.sourceRef || "")) warn(f, c, "sourceRef has no fact: reference");
    const opts = Array.isArray(q.options) ? q.options : [];
    const correct = opts.filter((o) => o && o.correct === true).length;
    if (correct !== 1) err(f, c, `${correct} correct options (need exactly 1)`);
    if (q.type === "TRUE_FALSE") {
      const t = opts.map((o) => o && o.text && o.text.am);
      if (opts.length !== 2 || t[0] !== "እውነት" || t[1] !== "ሀሰት") err(f, c, "TRUE_FALSE options must be exactly እውነት, ሀሰት");
      if (q.shuffleOptions !== false) err(f, c, "TRUE_FALSE needs shuffleOptions: false");
    } else if (opts.length < 2 || opts.length > maxOptions) err(f, c, `${opts.length} options (2..${maxOptions})`);
    const seen = new Set();
    for (const o of opts) {
      if (!o) continue;
      const am = o.text && o.text.am;
      if (!am && !o.media) err(f, c, "option without text.am or media");
      if (o.media && !mediaExists(o.media)) err(f, c, `option media ${o.media} not found`);
      const key = norm(am) + "|" + (o.media || "");
      if (seen.has(key)) err(f, c, `duplicate option "${am}"`);
      seen.add(key);
      if (am && REFERS.test(am) && q.shuffleOptions !== false) err(f, c, `option "${am}" refers to others: shuffleOptions must be false`);
    }
    if (q.status === "published" && !(q.explanation && q.explanation.am)) err(f, c, "published without explanation");
    const all = [q.text && q.text.am, q.explanation && q.explanation.am, ...opts.map((o) => o && o.text && o.text.am)].join(" ");
    if (SECOND_PERSON.test(all)) warn(f, c, "possible second-person (አንተ/አንቺ) form; use the neutral voice");
    if (/[ሠሣሥጐዉፀ]/.test(all)) warn(f, c, "old letter forms (ሠ ሣ ሥ ጐ ዉ ፀ); normalise");
  }
  if (/\t/.test(raw)) err(f, null, "tab characters in YAML");
}
console.log(`${files.length} file(s), ${count} question(s): ${errors} error(s), ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
