// Draws the 8 Zey Drive app screens used for the Google Play screenshots, for phone, 7-inch and
// 10-inch tablets, in HTML from the app's real content pack (assets/content/pack-am.zdpack), with the
// app's dark palette (its default theme), layouts, font (Noto Sans Ethiopic), Amharic labels
// (src/i18n/locales/am.json), licence vehicle drawings and lucide icons. Each screen is photographed
// with Chrome at the device's real pixel size.
//
//   phone      405 x 909 dp  @2.67 -> 1080 x 2424 (Pixel 9)
//   tablet-7   600 x 960 dp  @2  -> 1200 x 1920 (the app keeps its phone layout, 4-column sign grid)
//   tablet-10  800 x 1280 dp @2  -> 1600 x 2560 (the app scales text 1.3x from 768 dp)
//
// Then make_screenshots.py puts each capture on the brand background (with captions on phone).
// The drawings copy the app by hand: after a design change, compare them with the app again.
//
// Usage (from the repo root; needs Google Chrome and puppeteer-core):
//   PUPPETEER_CORE=<path to node_modules/puppeteer-core> node store-assets/play/draw_screens.js store-assets/play/captures
//
// The people, scores and progress shown are examples; every question, sign, section and label is real.
const fs = require("fs");
const path = require("path");

const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const REPO = path.resolve(__dirname, "../..");
const APP = path.join(REPO, "zey-drive-mobile").replace(/\\/g, "/");
const OUT = path.resolve(process.argv[2] || path.join(__dirname, "captures"));

const pack = JSON.parse(fs.readFileSync(`${APP}/assets/content/pack-am.zdpack`, "utf8"));
const i18n = JSON.parse(fs.readFileSync(`${APP}/src/i18n/locales/am.json`, "utf8"));
/** The app's Amharic label for a key, with {{placeholders}} filled in. */
function t(key, vars = {}) {
  const s = key.split(".").reduce((o, k) => o?.[k], i18n);
  if (typeof s !== "string") throw new Error(`no label ${key} in am.json`);
  return s.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k]);
}
const fontUrl = (w) =>
  "file:///" + `${APP}/node_modules/@expo-google-fonts/noto-sans-ethiopic/${w}/NotoSansEthiopic_${w}.ttf`.replace(/ /g, "%20");
const fileUrl = (p) => "file:///" + p.replace(/ /g, "%20");
const media = (key) => fileUrl(`${APP}/assets/content/media/${key}`);

// lucide icon -> inline SVG (stroke icons, 24x24)
function icon(name, { size = 24, color = "currentColor", stroke = 2 } = {}) {
  const src = fs.readFileSync(`${APP}/node_modules/lucide-react-native/dist/cjs/icons/${name}.js`, "utf8");
  const m = src.match(/createLucideIcon\(\s*"[^"]+",\s*(\[[\s\S]*?\])\s*\);/);
  const nodes = Function(`return ${m[1]}`)();
  const inner = nodes
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${inner}</svg>`;
}

// The licence vehicle drawings and category colours, read from the app.
const vehicleSource = fs.readFileSync(`${APP}/src/components/licence/vehiclePaths.ts`, "utf8");
const VEHICLES = Function(
  vehicleSource.replace(/export /g, "").replace(/: Record<string, string>/g, "") +
    "\nreturn { paths: VEHICLE_PATHS, viewBox: VEHICLE_VIEW_BOX, all: ALL_VEHICLES };",
)();
const LICENCE_COLOURS = Object.fromEntries(
  [...fs.readFileSync(`${APP}/src/components/licence/licenceIcons.ts`, "utf8").matchAll(/^\s*(\w+): "(#[0-9A-Fa-f]{6})"/gm)].map((m) => [m[1], m[2]]),
);
function vehicle(code, size) {
  const [, , w, h] = VEHICLES.viewBox.split(" ").map(Number);
  return `<svg width="${size}" height="${(size * h) / w}" viewBox="${VEHICLES.viewBox}" style="flex:none"><path d="${VEHICLES.paths[code]}" fill="#fff"/></svg>`;
}

// zey-drive-mobile/src/config/theme.ts and tailwind.config.js (dark)
const C = {
  bgFrom: "#0B1220", bgTo: "#162238", surface: "#111827", muted: "#1E293B", text: "#F1F5F9", text2: "#94A3B8", text3: "#64748B",
  border: "#1F2937", primary: "#10B981", primaryTint: "#0B2E26", primarySoft: "#134E3F", onPrimary: "#0F172A",
  accent: "#FBBF24", accentTint: "#2E2208", success: "#4ADE80", successTint: "#0E2A19", danger: "#F87171", dangerTint: "#3A1414",
  info: "#38BDF8", infoTint: "#0B2433", track: "#1F2937",
};
const TONE = {
  primary: [C.primaryTint, C.primary], success: [C.successTint, C.success], accent: [C.accentTint, C.accent],
  info: [C.infoTint, C.info], danger: [C.dangerTint, C.danger], neutral: [C.muted, C.text2],
};

let DEV = { name: "phone", w: 405, h: 909, dpr: 8 / 3, fontScale: 1 };
const cssFor = () => `
@font-face{font-family:N;font-weight:400;src:url('${fontUrl("400Regular")}')}
@font-face{font-family:N;font-weight:500;src:url('${fontUrl("500Medium")}')}
@font-face{font-family:N;font-weight:600;src:url('${fontUrl("600SemiBold")}')}
@font-face{font-family:N;font-weight:700;src:url('${fontUrl("700Bold")}')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${DEV.w}px;height:${DEV.h}px;overflow:hidden}
body{font-family:N;color:${C.text};background:linear-gradient(${C.bgFrom},${C.bgTo});display:flex;flex-direction:column}
.status{height:30px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 18px 0 22px;font-size:13px;font-weight:600}
.status .r{display:flex;gap:6px;align-items:center}
.main{flex:1;min-height:0;overflow:hidden;padding:0 10px}
.main>*{flex-shrink:0}
.col{display:flex;flex-direction:column}
.row{display:flex;align-items:center}
.grow{flex:1;min-width:0}
.tabs{height:64px;flex:none;background:${C.surface};border-top:1px solid ${C.border};display:flex;padding-top:8px}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;color:${C.text3};font-size:12px;font-weight:500;white-space:nowrap}
.tab.on{color:${C.primary}}
.gesture{height:18px;flex:none;display:flex;justify-content:center;align-items:center}
.gesture i{display:block;width:108px;height:4px;border-radius:4px;background:#CBD5E1}
.card{background:${C.surface};border:1px solid ${C.border};border-radius:16px;padding:16px}
.h1{font-size:28px;font-weight:700;line-height:1.4}
.h2{font-size:22px;font-weight:700;line-height:1.5}
.h3{font-size:18px;font-weight:600;line-height:1.55}
.body{font-size:16px;line-height:1.6}
.strong{font-size:16px;font-weight:600;line-height:1.6}
.callout{font-size:14px;line-height:1.6}
.label{font-size:14px;font-weight:600;line-height:1.6}
.cap{font-size:12px;line-height:1.6}
.muted{color:${C.text2}}
.badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;line-height:1.6;white-space:nowrap}
.bar{border-radius:8px;background:${C.track};overflow:hidden}.bar i{display:block;height:100%;border-radius:8px}
.hdr{flex:none;display:flex;align-items:center;min-height:56px;padding:0 8px}
.sech{margin:24px 0 12px}
.footer{flex:none;padding:12px 10px 4px;background:${C.surface};border-top:1px solid ${C.border}}
.under{flex:none;background:${C.surface}}
.btn{min-height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 14px;font-size:16px;font-weight:600;text-align:center}
.btn.primary{background:${C.primary};color:${C.onPrimary}}
.btn.secondary{background:${C.surface};border:1px solid ${C.border}}
`;

const statusBar = `<div class="status"><span>9:00</span><span class="r">
<svg width="16" height="13" viewBox="0 0 16 13"><path d="M8 12.5 0.3 3.6A12 12 0 0 1 15.7 3.6Z" fill="${C.text}"/></svg>
<svg width="22" height="12" viewBox="0 0 22 12"><rect x="0.5" y="0.5" width="18" height="11" rx="2.5" fill="none" stroke="${C.text}"/><rect x="2" y="2" width="15" height="8" rx="1.5" fill="${C.text}"/><rect x="19.5" y="4" width="2" height="4" rx="1" fill="${C.text}"/></svg>
</span></div>`;

const gesture = `<div class="gesture"><i></i></div>`;
const gestureOnSurface = `<div class="under">${gesture}</div>`;
function tabBar(active) {
  const tabs = [["house", "home"], ["book-open", "learn"], ["list-checks", "practice"], ["clipboard-check", "mock"], ["circle-user", "profile"]];
  return `<div class="tabs">${tabs.map(([ic, key], i) => `<div class="tab ${i === active ? "on" : ""}">${icon(ic, { size: 24, stroke: i === active ? 2.4 : 1.9 })}<span>${t("tabs." + key)}</span></div>`).join("")}</div><div class="under">${gesture}</div>`;
}

// components/ui
const badge = (label, tone, ic) => `<span class="badge" style="background:${TONE[tone][0]};color:${TONE[tone][1]}">${ic ? icon(ic, { size: 12, color: TONE[tone][1], stroke: 2.4 }) : ""}${label}</span>`;
function iconTile(name, tone, size = 44) {
  const [bg, fg] = TONE[tone];
  return `<div style="width:${size}px;height:${size}px;border-radius:12px;background:${bg};display:flex;align-items:center;justify-content:center;flex:none">${icon(name, { size: Math.round(size * 0.5), color: fg, stroke: 2.2 })}</div>`;
}
const iconButton = (name, { tonal = false, size = 22 } = {}) =>
  `<div style="width:44px;height:44px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;${tonal ? `background:${C.primaryTint}` : ""}">${icon(name, { size, color: tonal ? C.primary : C.text })}</div>`;
/** Compact Header: back button, centred title and subtitle, buttons on the right. */
const header = ({ title, subtitle, right = "", side = 48 }) => `<div class="hdr">
  <div style="width:${side}px;flex:none">${iconButton("chevron-left", { size: 26 })}</div>
  <div class="grow" style="text-align:center;padding:0 4px"><div class="h3" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</div>
  ${subtitle ? `<div class="cap muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${subtitle}</div>` : ""}</div>
  <div style="width:${side}px;flex:none;display:flex;justify-content:flex-end">${right}</div></div>`;
const sectionHeader = (title, subtitle) => `<div class="sech"><div class="h3">${title}</div>${subtitle ? `<div class="cap muted">${subtitle}</div>` : ""}</div>`;
const bar = (value, { height = 8, color = C.primary, track = C.track, style = "" } = {}) =>
  `<div class="bar" style="height:${height}px;background:${track};${style}"><i style="width:${Math.round(value * 100)}%;background:${color}"></i></div>`;

/** OptionCard: a lettered answer. state: idle | selected | correct | wrong. */
const LETTERS = "ሀለሐመሠረ";
function optionCard(index, text, state = "idle") {
  const look = {
    idle: [C.border, C.surface, C.muted, C.text2],
    selected: [C.primary, C.primaryTint, C.primary, C.onPrimary],
    correct: [C.success, C.successTint, C.success, C.onPrimary],
    wrong: [C.danger, C.dangerTint, C.danger, C.onPrimary],
  }[state];
  const mark = state === "correct" ? icon("check", { size: 18, color: C.onPrimary, stroke: 3 })
    : state === "wrong" ? icon("x", { size: 18, color: C.onPrimary, stroke: 3 }) : LETTERS[index];
  return `<div class="row" style="gap:12px;min-height:56px;border-radius:16px;border:2px solid ${look[0]};background:${look[1]};padding:12px 16px">
    <div style="width:36px;height:36px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;background:${look[2]};color:${look[3]};font-size:16px;font-weight:600;${state === "idle" ? `border:1px solid ${C.border}` : ""}">${mark}</div>
    <div class="body grow" style="${state === "idle" ? "" : "font-weight:500"}">${text}</div></div>`;
}

/** QuestionImage: the picture on its own card, centred. */
const questionImage = (key, size) => `<div style="display:flex;justify-content:center"><div style="background:${C.surface};border-radius:16px;padding:8px"><img src="${media(key)}" style="display:block;width:${size}px;height:${size}px;object-fit:contain;border-radius:8px"></div></div>`;

/** Progress ring like components/ui ProgressRing: percentage in the middle, label below it. */
function ring(value, size, stroke, color, label) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<div style="position:relative;width:${size}px;height:${size}px;flex:none">
    <svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${C.track}" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - value)}"/></svg>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
      <div style="font-size:${size >= 100 ? 28 : 18}px;font-weight:700;line-height:1.3">${Math.round(value * 100)}%</div>
      <div class="cap muted">${label}</div>
    </div></div>`;
}

const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${cssFor()}</style></head><body>${body}</body></html>`;
const optionsOf = (q) => pack.options.filter((o) => o.questionId === q.id).sort((a, b) => a.position - b.position);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Reading order and lesson numbers, like offline/pack/importPack.ts computeSectionOrder.
const BOOKS = [...pack.books].sort((a, b) => a.sort - b.sort);
const READING = (() => {
  const out = [];
  const walk = (bookId, parentId) =>
    pack.sections
      .filter((s) => s.bookId === bookId && (s.parentId ?? null) === parentId)
      .sort((a, z) => a.sort - z.sort || a.number.localeCompare(z.number, undefined, { numeric: true }))
      .forEach((s) => { out.push(s); walk(bookId, s.id); });
  for (const b of BOOKS) walk(b.id, null);
  return out;
})();
const bookOf = (s) => BOOKS.find((b) => b.id === s.bookId);
const chapterNo = (s) => BOOKS.indexOf(bookOf(s)) + 1;
const lessonNo = (s) => READING.filter((x) => x.bookId === s.bookId).indexOf(s) + 1;
const section = (number) => pack.sections.find((s) => s.number === number);
const lessonRef = (s) => t("learnOffline.lessonRef", { chapter: chapterNo(s), lesson: lessonNo(s) });

// ---------- 01. Learn: continue reading, traffic signs, chapters ----------
function learnScreen() {
  const current = section("1.1.2.3");
  const done = [12, 3]; // example reading progress
  const cards = BOOKS.map((b, i) => {
    const total = pack.sections.filter((s) => s.bookId === b.id).length, d = done[i] || 0;
    return `<div class="card">
      <div style="display:flex;gap:12px;align-items:flex-start">
        <div style="width:48px;height:48px;border-radius:12px;background:${C.primaryTint};color:${C.primary};display:flex;align-items:center;justify-content:center;flex:none" class="h3">${i + 1}</div>
        <div class="grow col" style="gap:4px"><div class="cap muted">${t("learnOffline.chapterN", { number: i + 1 })}</div>
          <div class="strong">${b.title}</div>
          <div class="row" style="gap:8px;margin-top:4px;flex-wrap:wrap"><span class="cap muted">${t("learnOffline.sectionsProgress", { done: d, total })}</span>${b.isFree ? badge(t("common.free"), "success") : ""}</div></div>
        <div style="margin-top:14px">${icon("chevron-right", { size: 20, color: C.text3 })}</div></div>
      ${d ? bar(d / total, { height: 6, style: "margin-top:12px" }) : ""}</div>`;
  }).join("");
  return page(`${statusBar}
    <div class="row" style="flex:none;align-items:flex-end;padding:8px 10px 12px">
      <div class="grow" style="padding-right:12px"><div class="h1">${t("learnOffline.title")}</div><div class="callout muted">${t("learnOffline.subtitle")}</div></div>
      <div class="row" style="gap:4px">${iconButton("search", { tonal: true })}${iconButton("bookmark", { tonal: true })}</div></div>
    <div class="main col" style="padding-top:8px;gap:16px">
      <div style="border-radius:16px;background:${C.primarySoft};padding:20px">
        <div class="row" style="gap:12px"><div style="width:48px;height:48px;border-radius:12px;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;flex:none">${icon("book-open", { size: 24, color: "#fff", stroke: 2.2 })}</div>
          <div class="grow" style="color:#fff"><div class="cap" style="opacity:.8">${t("learnOffline.continueReading")}</div><div class="strong">${current.title}</div>
          <div class="cap" style="opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lessonRef(current)} · ${bookOf(current).title}</div></div>
          ${icon("chevron-right", { size: 22, color: "#fff" })}</div>
        ${bar(0.62, { height: 6, color: "#fff", track: "rgba(255,255,255,.25)", style: "margin-top:16px" })}</div>
      <div class="card row" style="gap:12px">${iconTile("signpost", "accent", 48)}
        <div class="grow"><div class="strong">${t("signsOffline.title")}</div><div class="cap muted">${t("signsOffline.entrySubtitle")}</div></div>
        ${badge(t("common.free"), "success")}${icon("chevron-right", { size: 20, color: C.text3 })}</div>
      <div style="margin-top:8px"><div class="h3">${t("learnOffline.chapters")}</div><div class="cap muted">${t("learnOffline.chaptersHint")}</div></div>
      <div class="col" style="gap:12px">${cards}</div>
    </div>${tabBar(1)}`);
}

// ---------- 02. Practice: answered sign question with explanation ----------
function practiceScreen() {
  const q = pack.questions.find((x) => x.mediaKey === "signs/1.1.1/22.png");
  const topic = pack.topics.find((x) => x.id === q.topicId);
  const expl = q.explanation.replace(/\s*\(📖[^)]*\)\s*$/, "");
  const sec = READING.find((s) => s.id === (q.sectionIds || [])[0]) || section("1.1.1");
  return page(`${statusBar}
    ${header({ title: t("practiceOffline.session.counter", { current: 12, total: 78 }), subtitle: topic.name, right: iconButton("flag") })}
    <div style="flex:none;padding:4px 10px 8px">${bar(12 / 78, { height: 6 })}<div class="cap muted" style="margin-top:6px">${t("practiceOffline.session.answeredCount", { count: 12, total: 78 })}</div></div>
    <div class="main col" data-scroll="end" style="gap:16px;padding-top:8px;padding-bottom:32px">
      <div class="h3">${q.text}</div>
      ${questionImage(q.mediaKey, DEV.w < 600 ? 150 : 220)}
      <div class="col" style="gap:12px">${optionsOf(q).map((o, i) => optionCard(i, o.text, o.isCorrect ? "correct" : "idle")).join("")}</div>
      <div class="col" style="gap:12px;border-radius:16px;border:1px solid rgba(74,222,128,.3);background:${C.successTint};padding:16px">
        <div class="row" style="gap:8px;color:${C.success}">${icon("circle-check", { size: 22, color: C.success, stroke: 2.4 })}<span class="h3">${t("practiceOffline.session.correct")}</span></div>
        <div><div class="label muted">${t("practiceOffline.session.explanation")}</div><div class="callout" style="margin-top:4px">${expl}</div></div>
        <div class="row" style="gap:12px;min-height:48px;border-radius:12px;background:${C.surface};padding:8px 12px">${icon("book-open", { size: 20, color: C.primary, stroke: 2.2 })}
          <div class="grow"><div class="label" style="color:${C.primary}">${t("practiceOffline.session.readInBook", { chapter: chapterNo(sec), lesson: lessonNo(sec) })}</div><div class="cap muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sec.title}</div></div>
          ${icon("chevron-right", { size: 18, color: C.text3 })}</div>
      </div>
    </div>
    <div class="footer" style="display:flex;gap:12px"><div class="btn secondary grow">${icon("chevron-left", { size: 20 })}${t("practiceOffline.session.previous")}</div>
      <div class="btn primary grow">${t("practiceOffline.session.next")}${icon("chevron-right", { size: 20, color: C.onPrimary })}</div></div>${gestureOnSurface}`);
}

// ---------- 03. Mock test in progress ----------
function mockScreen() {
  const cfg = pack.mockTestConfigs[0];
  const q = pack.questions.find((x) => x.code === "q-1.1.3.1-003");
  const opts = optionsOf(q);
  const picked = opts.find((o) => o.isCorrect).id;
  const n = 18, total = cfg.totalQuestions;
  return page(`${statusBar}
    <div class="under" style="border-bottom:1px solid ${C.border};padding:8px 10px 12px">
      <div class="row" style="gap:8px">${iconButton("x")}
        <div class="grow"><div class="label">${t("mockOffline.common.questionOf", { n, total })}</div><div class="cap muted">${t("mockOffline.run.answeredOf", { answered: n, total })}</div></div>
        <div class="row" style="gap:6px;min-height:40px;border-radius:999px;border:1px solid ${C.border};background:${C.muted};padding:0 12px">${icon("clock", { size: 16, color: C.text2, stroke: 2.4 })}<span class="label">42:18</span></div>
        ${iconButton("layout-grid", { tonal: true })}</div>
      ${bar(n / total, { style: "margin-top:12px" })}</div>
    <div class="main col" style="gap:16px;padding-top:16px">
      <div class="cap muted">${t("mockOffline.common.questionN", { n })}</div>
      <div class="h3" style="margin-top:-8px">${q.text}</div>
      ${q.mediaKey ? questionImage(q.mediaKey, 200) : ""}
      <div class="col" style="gap:12px">${opts.map((o, i) => optionCard(i, o.text, o.id === picked ? "selected" : "idle")).join("")}</div>
    </div>
    <div class="footer row" style="gap:8px">
      <div style="width:48px;height:48px;border-radius:50%;flex:none;background:${C.primaryTint};display:flex;align-items:center;justify-content:center">${icon("chevron-left", { size: 22, color: C.primary })}</div>
      <div class="btn secondary grow" style="padding:0 8px">${icon("flag", { size: 20 })}${t("mockOffline.run.mark")}</div>
      <div class="btn primary grow">${t("mockOffline.run.next")}${icon("chevron-right", { size: 20, color: C.onPrimary })}</div></div>${gestureOnSurface}`);
}

// ---------- 04. Traffic sign list (grid: 4 columns from 600dp, 3 from 380dp, else 2) ----------
function signsScreen() {
  const cat = [...pack.trafficSignCategories].sort((a, b) => a.sort - b.sort)[0];
  const list = pack.trafficSigns.filter((x) => x.categoryId === cat.id).sort((a, b) => a.sort - b.sort);
  const cols = DEV.w >= 600 ? 4 : DEV.w >= 380 ? 3 : 2;
  const width = Math.floor((DEV.w - 20 - 12 * (cols - 1)) / cols);
  const tiles = list.map((x) => `<div class="col" style="width:${width}px;align-items:center;gap:8px;border-radius:16px;border:1px solid ${C.border};background:${C.surface};padding:12px">
      <div style="border-radius:12px;background:${C.muted};padding:8px"><img src="${media(x.mediaKey)}" style="display:block;width:${width - 42}px;height:${width - 42}px;object-fit:contain;border-radius:8px"></div>
      <div class="label" style="text-align:center">${x.name}</div></div>`).join("");
  return page(`${statusBar}
    ${header({ title: cat.name })}
    <div class="main col" style="gap:16px;padding-top:8px">
      ${cat.description ? `<div class="callout muted">${cat.description}</div>` : ""}
      <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:stretch">${tiles}</div>
    </div>${gesture}`);
}

// ---------- 05. Section reader: the priority signs, with their table ----------
function inline(md) {
  return esc(md).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}
function markdown(md) {
  const out = [];
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    if (l.startsWith("### ")) out.push(`<div style="font-size:18px;font-weight:700;line-height:1.5;margin-top:4px">${inline(l.slice(4))}</div>`);
    else if (l.startsWith("> ")) out.push(`<div style="border-left:4px solid ${C.accent};background:${C.accentTint};border-radius:0 12px 12px 0;padding:10px 12px;font-size:14px;line-height:1.7">${inline(l.slice(2))}</div>`);
    else if (l.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(lines[i++].trim());
      i--;
      const cells = (r) => r.slice(1, -1).split("|").map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      const cell = (c) => {
        const img = c.match(/!\[[^\]]*\]\(media:([^)]+)\)/);
        return img ? `<img src="${media(img[1])}" style="width:52px;height:52px;object-fit:contain;border-radius:8px">` : inline(c);
      };
      out.push(`<div style="border:1px solid ${C.border};border-radius:14px;overflow:hidden;background:${C.surface}">
        <div style="display:grid;grid-template-columns:40px 76px 1fr;background:${C.muted};font-size:13px;font-weight:700;color:${C.primary}">${head.map((h) => `<div style="padding:9px 8px;text-align:center">${inline(h)}</div>`).join("")}</div>
        ${body.map((r, k) => `<div style="display:grid;grid-template-columns:40px 76px 1fr;align-items:center;border-top:1px solid ${C.border};">
          <div style="text-align:center;font-size:13px;font-weight:600;color:${C.text2}">${cell(r[0])}</div>
          <div style="display:flex;justify-content:center;padding:8px 4px">${cell(r[1])}</div>
          <div style="font-size:13.5px;line-height:1.6;padding:8px 10px 8px 4px">${cell(r[2])}</div></div>`).join("")}
      </div>`);
    } else out.push(`<div style="font-size:15px;line-height:1.75">${inline(l)}</div>`);
  }
  return out.join("");
}
function readerScreen() {
  const s = section("1.1.2.3");
  const i = READING.indexOf(s);
  const prev = READING[i - 1], next = READING[i + 1];
  const pager = (x, dir) => `<div class="row grow" style="gap:8px;min-height:48px;padding:8px 12px;${dir === "next" ? "text-align:right" : ""}">
    ${dir === "previous" ? icon("chevron-left", { size: 20, color: C.primary }) : ""}
    <div class="grow"><div class="cap muted">${t("learnOffline." + dir)}</div><div class="label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lessonNo(x)}. ${x.title}</div></div>
    ${dir === "next" ? icon("chevron-right", { size: 20, color: C.primary }) : ""}</div>`;
  const count = pack.questions.filter((q) => q.sectionIds.includes(s.id)).length;
  return page(`${statusBar}
    ${header({
      title: t("learnOffline.lessonN", { number: lessonNo(s) }),
      subtitle: `${t("learnOffline.chapterN", { number: chapterNo(s) })} · ${bookOf(s).title}`,
      right: iconButton("type") + iconButton("bookmark-check", { tonal: true }),
      side: 88,
    })}
    <div class="main col" style="gap:20px;padding-top:8px">
      <div class="col" style="gap:8px"><div class="row" style="gap:8px">${badge(lessonRef(s), "primary")}${s.isFree ? badge(t("common.free"), "success") : ""}</div>
        <div class="h1">${s.title}</div></div>
      ${markdown(s.bodyMd)}
      <div class="row" style="gap:12px;border-radius:16px;background:${C.muted};padding:16px">${iconTile("list-checks", "primary", 44)}
        <div class="grow"><div class="strong">${t("learnOffline.practiceSection")}</div><div class="cap muted">${t("learnOffline.practiceSectionCount", { count })}</div></div></div>
    </div>
    <div class="footer" style="display:flex;gap:8px;padding:4px 8px 0">${pager(prev, "previous")}${pager(next, "next")}</div>${gestureOnSurface}`);
}

// ---------- 00. Home: greeting, licence, continue, quick actions, readiness, daily goal ----------
function homeScreen() {
  const topic = pack.topics.find((x) => x.name === "ቅድሚያ የሚያሰጡ ምልክቶች") || pack.topics.find((x) => x.parentId);
  const lc = pack.licenceCategories.find((l) => l.code === "AUTO");
  const actions = [["book-open", "#047857", "actionRead"], ["list-checks", "#1D4ED8", "actionPractice"], ["clipboard-check", "#C2410C", "actionMock"], ["signpost", "#6D28D9", "actionSigns"]];
  return page(`${statusBar}<div class="main" style="padding-top:8px">
    <div style="display:flex;align-items:flex-start;gap:12px">
      <div class="grow"><div class="callout muted">${t("home.greetingMorning")}</div><div class="h1">ሔዋን</div></div>
      <span class="row" style="gap:6px;border-radius:999px;background:${C.surface};border:1px solid ${C.border};padding:6px 12px;margin-top:6px">${icon("languages", { size: 16, color: C.primary, stroke: 2.2 })}<span class="label">አማርኛ</span></span>
    </div>
    <div class="row" style="gap:12px;margin-top:12px;border-radius:16px;background:${LICENCE_COLOURS[lc.code]};padding:16px">
      <div style="width:64px;height:48px;border-radius:12px;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;flex:none">${vehicle(lc.code, 48)}</div>
      <div class="grow" style="color:#fff"><div class="cap" style="opacity:.8">${t("home.licenceCategory")}</div><div class="h2">${lc.name}</div></div>
      ${icon("chevron-right", { size: 26, color: "#fff", stroke: 2.4 })}</div>
    <div class="row" style="gap:8px;margin-top:12px">${badge(t("sync.online"), "primary", "wifi")}${badge(t("home.premiumActive"), "accent", "crown")}</div>
    <div class="card" style="margin-top:14px">
      <div class="cap muted" style="margin-bottom:8px">${t("home.continueTitle")}</div>
      <div class="row" style="gap:12px">${iconTile("list-checks", "primary", 48)}
        <div class="grow"><div class="strong">${t("home.continuePractice", { name: topic.name })}</div><div class="cap muted">${t("home.continuePracticeMeta", { current: 12, total: 20 })}</div></div>
        <div style="width:44px;height:44px;border-radius:50%;background:${C.primary};display:flex;align-items:center;justify-content:center;flex:none">${icon("play", { size: 20, color: C.onPrimary })}</div></div>
      ${bar(0.6, { height: 6, style: "margin-top:12px" })}
    </div>
    ${sectionHeader(t("home.quickActions"))}
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:12px">
      ${actions.map(([ic, colour, key]) => `<div class="row" style="width:48.5%;min-height:76px;gap:10px;border-radius:16px;background:${colour};padding:12px;color:#fff">
        <div style="width:44px;height:44px;border-radius:12px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;flex:none">${icon(ic, { size: 22, color: "#fff", stroke: 2.2 })}</div>
        <div class="label grow" style="line-height:1.45">${t("home." + key)}</div></div>`).join("")}
    </div>
    <div class="card row" style="margin-top:24px;gap:16px">
      ${ring(0.74, 92, 9, C.success, t("home.readinessLabel"))}
      <div class="grow"><div class="h3">${t("home.readinessTitle")}</div><div class="callout muted" style="margin-top:4px">${t("home.readinessHint")}</div></div>
    </div>
    ${sectionHeader(t("home.dailyGoal"))}
    <div style="display:flex;gap:12px">
      ${[["flame", "accent", t("home.streakValue", { count: 5 }), t("home.streak")], ["target", "primary", "14/20", t("home.dailyGoal")]].map(([ic, tone, v, l]) => `<div class="card grow" style="padding:14px">${icon(ic, { size: 22, color: TONE[tone][1] })}<div class="h2" style="margin-top:6px">${v}</div><div class="cap muted">${l}</div></div>`).join("")}
    </div>
    ${bar(0.7, { style: "margin-top:12px" })}
    ${sectionHeader(t("home.more"))}
    <div class="card" style="padding:4px 0">
      ${[["flag", t("home.flaggedQuestions"), t("home.flaggedDesc")], ["badge-check", t("home.verifyPayment"), t("home.verifyPaymentDesc")]].map(([ic, a, b]) => `<div class="row" style="gap:12px;padding:10px 16px">${iconTile(ic, "primary", 40)}
        <div class="grow"><div class="strong">${a}</div><div class="cap muted">${b}</div></div>${icon("chevron-right", { size: 18, color: C.text3 })}</div>`).join("")}
    </div>
  </div>${tabBar(0)}`);
}

// ---------- 07. Practice result with mistakes to review (sign questions, with pictures) ----------
function reviewScreen() {
  const topic = pack.topics.find((x) => x.name === "ቅድሚያ የሚያሰጡ ምልክቶች");
  const qs = pack.questions.filter((q) => q.mediaKey && q.mediaKey.startsWith("signs/1.1.2.3/") && q.type !== "TRUE_FALSE")
    .filter((q) => optionsOf(q).length >= 3).slice(0, 3);
  const sec = section("1.1.2.3");
  const cards = qs.map((q) => {
    const opts = optionsOf(q);
    const right = opts.find((o) => o.isCorrect), ri = opts.indexOf(right);
    const wrong = opts.find((o) => !o.isCorrect), wi = opts.indexOf(wrong);
    const line = (ic, col, label, letter, text) => `<div style="display:flex;gap:8px"><div style="padding-top:2px">${icon(ic, { size: 18, color: col })}</div>
      <div class="grow"><div class="cap muted">${label}</div><div class="callout" style="color:${col}">${letter}  ${text}</div></div></div>`;
    return `<div class="card col" style="gap:12px">
      <div class="strong">${q.text}</div>
      <img src="${media(q.mediaKey)}" style="width:84px;height:84px;object-fit:contain;border-radius:8px">
      ${line("circle-x", C.danger, t("practiceOffline.summary.yourAnswer"), LETTERS[wi], wrong.text)}
      ${line("circle-check", C.success, t("practiceOffline.summary.correctAnswer"), LETTERS[ri], right.text)}
      <div class="row label" style="gap:8px;color:${C.primary}">${icon("book-open", { size: 18, color: C.primary })}${t("practiceOffline.session.readInBook", { chapter: chapterNo(sec), lesson: lessonNo(sec) })}</div>
    </div>`;
  }).join("");
  const phone = DEV.w < 600;
  return page(`${statusBar}
    <div class="hdr"><div style="width:48px"></div><div class="h3 grow" style="text-align:center">${t("practiceOffline.summary.title")}</div>${iconButton("x", { size: 24 })}</div>
    <div class="main col" style="gap:${phone ? 12 : 18}px">
      <div class="col" style="align-items:center;gap:6px">
        ${ring(0.85, phone ? 128 : 160, phone ? 12 : 14, C.success, t("practiceOffline.summary.accuracy"))}
        <div class="label muted">${topic.name}</div>
        <div class="row" style="gap:8px">${icon("party-popper", { size: 20, color: C.success })}<span class="h3">${t("practiceOffline.summary.great")}</span></div>
      </div>
      <div class="card" style="display:flex;padding:12px 6px">
        ${[["20 / 20", "answered", C.text], ["17", "correct", C.success], ["3", "wrong", C.danger]].map(([v, key, col]) => `<div class="grow" style="text-align:center"><div class="h2" style="color:${col}">${v}</div><div class="cap muted">${t("practiceOffline.summary." + key)}</div></div>`).join("")}
      </div>
      <div class="h3">${t("practiceOffline.summary.reviewMistakes")}</div>
      ${cards}
    </div>
    <div class="footer col" style="gap:12px;padding-bottom:0"><div class="btn primary">${icon("circle-x", { size: 20, color: C.onPrimary })}${t("practiceOffline.summary.practiseMistakes")}</div>
      <div style="display:flex;gap:12px"><div class="btn secondary grow" style="font-size:14px">${icon("rotate-ccw", { size: 18 })}${t("practiceOffline.summary.practiseAgain")}</div>
      <div class="btn grow" style="font-size:14px;color:${C.primary}">${t("practiceOffline.summary.backToPractice")}</div></div></div>${gestureOnSurface}`);
}

// ---------- 00. Licence categories: the grid of vehicle tiles ----------
function licenceScreen() {
  const categories = [...pack.licenceCategories].sort((a, b) => a.sort - b.sort);
  const tiles = categories.map((c) => {
    const all = c.code === "ALL", selected = c.code === "AUTO";
    const art = all
      ? `<div class="row" style="height:60px;gap:16px">${VEHICLES.all.map((code) => vehicle(code, 60)).join("")}</div>`
      : vehicle(c.code, 80);
    return `<div class="col" style="position:relative;width:${all ? "100%" : "48.5%"};min-height:136px;align-items:center;border-radius:16px;border:3px solid ${selected ? "#fff" : "transparent"};background:${LICENCE_COLOURS[c.code]};padding:12px 8px;color:#fff;text-align:center">
      ${art}<div class="strong" style="margin-top:4px">${c.name}</div>${c.description ? `<div class="cap" style="margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${c.description}</div>` : ""}
      ${selected ? `<div style="position:absolute;right:-8px;top:-8px;width:28px;height:28px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center">${icon("check", { size: 18, color: C.surface, stroke: 3 })}</div>` : ""}</div>`;
  }).join("");
  return page(`${statusBar}
    ${header({ title: t("home.licenceCategory") })}
    <div class="main" style="padding-top:4px">
      <div class="h2">${t("home.licenceCategorySheetTitle")}</div>
      <div class="callout muted" style="margin-top:4px">${t("home.licenceCategorySheetSubtitle")}</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:stretch;row-gap:12px;margin-top:16px">${tiles}</div>
    </div>${gesture}`);
}

const SCREENS = [
  ["01-learn", learnScreen], ["02-practice", practiceScreen], ["03-mock-test", mockScreen], ["04-signs", signsScreen],
  ["05-reader", readerScreen], ["00-home", homeScreen], ["07-review", reviewScreen], ["00-licence", licenceScreen],
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--allow-file-access-from-files"] });
  const tab = await browser.newPage();
  const devices = [
    { name: "phone", w: 405, h: 909, dpr: 8 / 3, fontScale: 1 },    // 1080x2424, like the Pixel 9
    { name: "tablet-7", w: 600, h: 960, dpr: 2, fontScale: 1 },     // 1200x1920, 600dp: phone layout
    { name: "tablet-10", w: 800, h: 1280, dpr: 2, fontScale: 1.3 }, // 1600x2560, 800dp: app scales text 1.3x
  ];
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  for (const dev of devices) {
    DEV = dev;
    const dir = path.join(OUT, dev.name);
    fs.mkdirSync(dir, { recursive: true });
    await tab.setViewport({ width: dev.w, height: dev.h, deviceScaleFactor: dev.dpr });
    for (const [name, fn] of SCREENS) {
      if (only && !only.includes(name)) continue;
      const f = path.join(dir, `${name}.html`);
      fs.writeFileSync(f, fn(), "utf8");
      await tab.goto("file:///" + f.replace(/\\/g, "/").replace(/ /g, "%20"), { waitUntil: "load" });
      await tab.evaluate(() => document.fonts.ready);
      if (dev.fontScale !== 1) {
        await tab.evaluate((k) => {
          const els = [...document.querySelectorAll("body > div:not(.status):not(.tabs) *, body > div:not(.status):not(.tabs)")];
          const sizes = els.map((el) => parseFloat(getComputedStyle(el).fontSize));
          els.forEach((el, i) => { el.style.fontSize = sizes[i] * k + "px"; });
        }, dev.fontScale);
      }
      await tab.evaluate(() => document.querySelectorAll("[data-scroll=end]").forEach((el) => (el.scrollTop = el.scrollHeight)));
      await tab.screenshot({ path: path.join(dir, `${name}.png`) });
      fs.unlinkSync(f);
      console.log("drew", dev.name, name);
    }
  }
  await browser.close();
})();
