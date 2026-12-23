// Draws the 8 Zey Drive app screens used for the Google Play screenshots, for phone, 7-inch and
// 10-inch tablets, in HTML from the app's real content pack (assets/content/pack-am.zdpack), with the
// app's light palette, font (Noto Sans Ethiopic), Amharic labels (src/i18n/locales/am.json) and
// lucide icons. Each screen is photographed with Chrome at the device's real pixel size.
//
//   phone      360 x 808 dp  @3  -> 1080 x 2424 (Pixel 9)
//   tablet-7   600 x 960 dp  @2  -> 1200 x 1920 (the app keeps its phone layout, 4-column sign grid)
//   tablet-10  800 x 1280 dp @2  -> 1600 x 2560 (the app scales text 1.3x from 768 dp)
//
// Then make_screenshots.py puts each capture on the brand background (with captions on phone).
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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

// zey-drive-mobile/src/config/theme.ts (light)
const C = {
  bgFrom: "#FBFAF6", bgTo: "#E9F1EB", card: "#FFFFFF", text: "#0F172A", text2: "#475569", text3: "#94A3B8",
  border: "#E2E8F0", primary: "#047857", primaryTint: "#ECFDF5", accent: "#F59E0B", accentText: "#B45309",
  accentTint: "#FFFBEB", success: "#16A34A", successTint: "#F0FDF4", danger: "#DC2626", dangerTint: "#FEF2F2",
  info: "#2563EB", infoTint: "#EFF6FF", track: "#E2E8F0",
};
const TONE = {
  primary: [C.primaryTint, C.primary], success: [C.successTint, C.success], accent: [C.accentTint, C.accentText],
  info: [C.infoTint, C.info], danger: [C.dangerTint, C.danger],
};

let DEV = { name: "phone", w: 360, h: 808, dpr: 3, fontScale: 1 };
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
.main{flex:1;overflow:hidden;padding:6px 16px 0}
.main>*{flex-shrink:0}
.tabs{height:66px;flex:none;background:#fff;border-top:1px solid ${C.border};display:flex;padding-top:7px}
.tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;color:${C.text3};font-size:11px;font-weight:500}
.tab.on{color:${C.primary}}
.gesture{height:18px;flex:none;background:#fff;display:flex;justify-content:center;align-items:center}
.gesture i{display:block;width:108px;height:4px;border-radius:4px;background:#1E293B}
.card{background:${C.card};border:1px solid ${C.border};border-radius:16px}
.shadow{box-shadow:0 1px 2px rgba(15,23,42,.06),0 1px 3px rgba(15,23,42,.05)}
.pill{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600}
.bar{height:6px;border-radius:6px;background:${C.track};overflow:hidden}.bar i{display:block;height:100%;background:${C.primary};border-radius:6px}
.hdr{display:flex;align-items:center;gap:8px;min-height:44px}
.sech{font-size:15px;font-weight:700;margin:20px 0 10px}
.footer{flex:none;padding:10px 16px 4px;background:rgba(251,250,246,.96);border-top:1px solid ${C.border}}
.btn{border-radius:14px;text-align:center;padding:12px;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;gap:8px}
`;

const statusBar = `<div class="status"><span>9:00</span><span class="r">
<svg width="16" height="13" viewBox="0 0 16 13"><path d="M8 12.5 0.3 3.6A12 12 0 0 1 15.7 3.6Z" fill="${C.text}"/></svg>
<svg width="22" height="12" viewBox="0 0 22 12"><rect x="0.5" y="0.5" width="18" height="11" rx="2.5" fill="none" stroke="${C.text}"/><rect x="2" y="2" width="15" height="8" rx="1.5" fill="${C.text}"/><rect x="19.5" y="4" width="2" height="4" rx="1" fill="${C.text}"/></svg>
</span></div>`;

function tabBar(active) {
  const t = [["house", "መነሻ"], ["book-open", "ትምህርት"], ["list-checks", "ልምምድ"], ["clipboard-check", "ሞዴል ፈተና"], ["circle-user", "መገለጫ"]];
  return `<div class="tabs">${t.map(([ic, l], i) => `<div class="tab ${i === active ? "on" : ""}">${icon(ic, { size: 23 })}<span>${l}</span></div>`).join("")}</div><div class="gesture"><i></i></div>`;
}
const gestureOnly = `<div class="gesture" style="background:transparent"><i></i></div>`;

function iconTile(name, tone, size = 44) {
  const [bg, fg] = TONE[tone];
  return `<div style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.3)}px;background:${bg};display:flex;align-items:center;justify-content:center;flex:none">${icon(name, { size: Math.round(size * 0.5), color: fg })}</div>`;
}

/** Progress ring like components/ui ProgressRing: percentage in the middle, label below it. */
function ring(value, size, stroke, color, label) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<div style="position:relative;width:${size}px;height:${size}px;flex:none">
    <svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${C.track}" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - value)}"/></svg>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
      <div style="font-size:${Math.round(size * 0.24)}px;font-weight:700;line-height:1.1">${Math.round(value * 100)}%</div>
      <div style="font-size:${Math.max(11, Math.round(size * 0.085))}px;color:${C.text2};font-weight:500">${label}</div>
    </div></div>`;
}

const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${cssFor()}</style></head><body>${body}</body></html>`;
const optionsOf = (q) => pack.options.filter((o) => o.questionId === q.id).sort((a, b) => a.position - b.position);
const LETTERS = "ሀለሐመሠረሰ";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- 01. Learn: chapter list ----------
function learnScreen() {
  const books = [...pack.books].sort((a, b) => a.sort - b.sort);
  const secCount = {};
  for (const s of pack.sections) secCount[s.bookId] = (secCount[s.bookId] || 0) + 1;
  const done = { 0: 34, 1: 9, 2: 4 }; // example reading progress
  const sec111 = pack.sections.find((s) => s.number === "1.1.1");
  const rows = books.map((b, i) => {
    const total = secCount[b.id] || 0, d = Math.min(done[i] || 0, total), pct = total ? Math.round((d / total) * 100) : 0;
    return `<div class="card" style="padding:12px 14px;margin-bottom:9px;display:flex;gap:12px;align-items:center">
      <div style="width:40px;height:40px;border-radius:12px;background:${C.primaryTint};color:${C.primary};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;flex:none">${i + 1}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:11.5px;color:${C.text3};font-weight:500">ምዕራፍ ${i + 1}</div>
        <div style="font-size:14px;font-weight:600;line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${b.title}</div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:6px"><div class="bar" style="flex:1"><i style="width:${pct}%"></i></div><span style="font-size:11px;color:${C.text2}">ክፍሎች፦ ${d} / ${total}</span></div>
      </div>${icon("chevron-right", { size: 18, color: C.text3 })}</div>`;
  }).join("");
  return page(`${statusBar}<div class="main">
    <div style="font-size:26px;font-weight:700;margin-top:4px">ትምህርት</div>
    <div style="font-size:13px;color:${C.text2};margin:2px 0 12px">የመንጃ ፈቃድ መማሪያ መጽሐፍ — ያለ ኢንተርኔት</div>
    <div class="card" style="display:flex;align-items:center;gap:10px;padding:11px 14px;margin-bottom:12px;color:${C.text3};font-size:13px">${icon("search", { size: 18, color: C.text3 })}ክፍል፣ ምልክት ወይም ጥያቄ ይፈልጉ…</div>
    <div style="border-radius:16px;padding:14px;margin-bottom:14px;background:linear-gradient(135deg,${C.primary},#065F46);color:#fff">
      <div style="font-size:12px;opacity:.85;font-weight:500">ንባብዎን ይቀጥሉ</div>
      <div style="font-size:15px;font-weight:700;margin:3px 0 8px;line-height:1.45">1.1.1 ${sec111.title}</div>
      <div style="height:6px;border-radius:6px;background:rgba(255,255,255,.25)"><i style="display:block;width:62%;height:100%;border-radius:6px;background:${C.accent}"></i></div>
    </div>
    <div style="font-size:15px;font-weight:700;margin-bottom:8px">ምዕራፎች</div>
    ${rows}
  </div>${tabBar(1)}`);
}

// ---------- 02. Practice: answered sign question with explanation ----------
function practiceScreen() {
  const q = pack.questions.find((x) => x.mediaKey === "signs/1.1.1/22.png");
  const opts = optionsOf(q);
  const topic = pack.topics.find((t) => t.id === q.topicId);
  const expl = q.explanation.replace(/\s*\(📖[^)]*\)\s*$/, "");
  const optHtml = opts.map((o, i) => {
    const ok = o.isCorrect;
    return `<div style="display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:14px;margin-bottom:8px;border:1.5px solid ${ok ? C.success : C.border};background:${ok ? C.successTint : "#fff"}">
      <div style="width:26px;height:26px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;${ok ? `background:${C.success};color:#fff` : `border:1.5px solid ${C.border};color:${C.text2}`}">${ok ? icon("check", { size: 15, color: "#fff", stroke: 3 }) : LETTERS[i]}</div>
      <div style="font-size:14px;font-weight:${ok ? 600 : 500};line-height:1.45">${o.text}</div></div>`;
  }).join("");
  return page(`${statusBar}<div class="main" style="padding-top:4px">
    <div class="hdr">${icon("chevron-left", { size: 24 })}<div style="flex:1;font-size:16px;font-weight:700">${topic.name}</div>${icon("flag", { size: 20, color: C.text3 })}</div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:${C.text2};margin:6px 0 6px"><span>ጥያቄ 12 / 78</span><span style="color:${C.success};font-weight:600">11 ትክክል</span></div>
    <div class="bar" style="margin-bottom:12px"><i style="width:15%"></i></div>
    <div class="card" style="padding:14px;margin-bottom:12px">
      <div style="display:flex;justify-content:center;margin-bottom:10px"><img src="${media(q.mediaKey)}" style="height:150px"></div>
      <div style="font-size:16px;font-weight:700;line-height:1.5">${q.text}</div>
    </div>
    ${optHtml}
    <div style="border-radius:14px;background:${C.accentTint};border:1px solid #FDE68A;padding:11px 12px;margin-top:4px">
      <div style="display:flex;align-items:center;gap:6px;color:${C.accentText};font-weight:700;font-size:13px">${icon("lightbulb", { size: 16, color: C.accentText })}ማብራሪያ</div>
      <div style="font-size:13px;line-height:1.6;color:${C.text};margin-top:4px">${expl}</div>
    </div>
    <div class="btn" style="margin-top:12px;background:${C.primary};color:#fff">ቀጣይ</div>
  </div>${gestureOnly}`);
}

// ---------- 03. Mock test in progress ----------
function mockScreen() {
  const cfg = pack.mockTestConfigs[0];
  const q = pack.questions.find((x) => x.code === "q-1.1.3.1-003");
  const opts = optionsOf(q);
  const picked = opts.find((o) => o.isCorrect).id;
  const n = 18;
  const optHtml = opts.map((o) => {
    const on = o.id === picked;
    return `<div style="display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;margin-bottom:9px;border:1.5px solid ${on ? C.primary : C.border};background:${on ? C.primaryTint : "#fff"}">
      <div style="width:22px;height:22px;border-radius:50%;flex:none;border:2px solid ${on ? C.primary : C.text3};display:flex;align-items:center;justify-content:center">${on ? `<i style="display:block;width:11px;height:11px;border-radius:50%;background:${C.primary}"></i>` : ""}</div>
      <div style="font-size:14.5px;font-weight:${on ? 600 : 500};line-height:1.45">${o.text}</div></div>`;
  }).join("");
  const chips = DEV.w >= 600 ? 15 : 10;
  const dots = Array.from({ length: chips }, (_, i) => {
    const k = i + 13, cur = k === n, ans = k < n;
    return `<div style="width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;${cur ? `background:${C.primary};color:#fff` : ans ? `background:${C.primaryTint};color:${C.primary}` : `background:#fff;border:1px solid ${C.border};color:${C.text3}`}">${k}</div>`;
  }).join("");
  return page(`${statusBar}<div class="main" style="padding-top:4px">
    <div class="hdr">${icon("chevron-left", { size: 24 })}<div style="flex:1;font-size:16px;font-weight:700">ሞዴል ፈተና</div>
      <span class="pill" style="background:${C.accentTint};color:${C.accentText}">${icon("timer", { size: 15, color: C.accentText })}42:18</span></div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:${C.text2};margin:8px 0 6px"><span>ጥያቄ ${n} / ${cfg.totalQuestions}</span><span>የማለፊያ ነጥብ፦ ${cfg.passMark}</span></div>
    <div class="bar" style="margin-bottom:12px"><i style="width:${Math.round(((n - 1) / cfg.totalQuestions) * 100)}%"></i></div>
    <div style="display:flex;justify-content:space-between;margin-bottom:14px">${dots}</div>
    <div class="card" style="padding:16px;margin-bottom:14px">
      <div style="font-size:12px;color:${C.text3};font-weight:500;margin-bottom:4px">ጥያቄ ${n}</div>
      <div style="font-size:17px;font-weight:700;line-height:1.55">${q.text}</div>
    </div>
    ${optHtml}
    <div style="display:flex;gap:10px;margin-top:10px">
      <div class="btn" style="flex:1;border:1.5px solid ${C.border};background:#fff;font-weight:600;color:${C.text2}">ቀዳሚ</div>
      <div class="btn" style="flex:1;background:${C.primary};color:#fff">ቀጣይ</div>
    </div>
    <div style="text-align:center;font-size:12.5px;color:${C.text3};margin-top:12px">${cfg.totalQuestions} ጥያቄዎች · ${cfg.durationMinutes} ደቂቃ</div>
  </div>${tabBar(3)}`);
}

// ---------- 04. Traffic sign library (grid: 4 columns from 600dp, 3 from 380dp, else 2) ----------
function signsScreen() {
  const cat = [...pack.trafficSignCategories].sort((a, b) => a.sort - b.sort)[0];
  const list = pack.trafficSigns.filter((x) => x.categoryId === cat.id).sort((a, b) => a.sort - b.sort);
  const cols = DEV.w >= 600 ? 4 : DEV.w >= 380 ? 3 : 2;
  const tiles = list.map((x) => `<div class="card" style="width:calc((100% - ${(cols - 1) * 12}px) / ${cols});padding:10px 8px 10px;display:flex;flex-direction:column;align-items:center;gap:6px">
      <img src="${media(x.mediaKey)}" style="width:72%;aspect-ratio:1;object-fit:contain">
      <div style="font-size:12.5px;font-weight:600;text-align:center;line-height:1.45">${x.name}</div></div>`).join("");
  return page(`${statusBar}<div class="main" style="padding-top:4px">
    <div class="hdr">${icon("chevron-left", { size: 24 })}<div style="flex:1;font-size:16px;font-weight:700">${cat.name}</div></div>
    <div style="font-size:12.5px;color:${C.text2};margin:6px 0 12px">${list.length} ምልክቶች · 1.1.1</div>
    <div style="display:flex;flex-wrap:wrap;gap:12px">${tiles}</div>
  </div>${tabBar(1)}`);
}

// ---------- 05. Section reader: §1.1.2.3 (priority signs, with its sign table) ----------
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
        return img ? `<img src="${media(img[1])}" style="width:52px;height:52px;object-fit:contain">` : inline(c);
      };
      out.push(`<div style="border:1px solid ${C.border};border-radius:14px;overflow:hidden;background:#fff">
        <div style="display:grid;grid-template-columns:40px 76px 1fr;background:${C.primaryTint};font-size:13px;font-weight:700;color:${C.primary}">${head.map((h) => `<div style="padding:9px 8px;text-align:center">${inline(h)}</div>`).join("")}</div>
        ${body.map((r, k) => `<div style="display:grid;grid-template-columns:40px 76px 1fr;align-items:center;border-top:1px solid ${C.border};${k % 2 ? "background:#FAFBFC" : ""}">
          <div style="text-align:center;font-size:13px;font-weight:600;color:${C.text2}">${cell(r[0])}</div>
          <div style="display:flex;justify-content:center;padding:8px 4px">${cell(r[1])}</div>
          <div style="font-size:13.5px;line-height:1.6;padding:8px 10px 8px 4px">${cell(r[2])}</div></div>`).join("")}
      </div>`);
    } else out.push(`<div style="font-size:15px;line-height:1.75">${inline(l)}</div>`);
  }
  return out.join("");
}
function readerScreen() {
  const s = pack.sections.find((x) => x.number === "1.1.2.3");
  const book = pack.books.find((b) => b.id === s.bookId);
  const sorted = pack.sections.filter((x) => x.bookId === s.bookId).sort((a, b) => a.sort - b.sort);
  const ordered = [...pack.sections].sort((a, b) => {
    const pa = a.number.split(".").map(Number), pb = b.number.split(".").map(Number);
    for (let k = 0; k < Math.max(pa.length, pb.length); k++) if ((pa[k] ?? -1) !== (pb[k] ?? -1)) return (pa[k] ?? -1) - (pb[k] ?? -1);
    return 0;
  });
  const idx = ordered.findIndex((x) => x.id === s.id);
  const prev = ordered[idx - 1], next = ordered[idx + 1];
  void sorted;
  return page(`${statusBar}
    <div style="padding:2px 10px 0 12px;flex:none"><div class="hdr">${icon("chevron-left", { size: 24 })}
      <div style="flex:1;min-width:0"><div style="font-size:16px;font-weight:700">§${s.number}</div>
      <div style="font-size:11.5px;color:${C.text2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">ምዕራፍ ${book.number} · ${book.title}</div></div>
      <div style="padding:8px">${icon("type", { size: 21, color: C.text2 })}</div>
      <div style="padding:8px;border-radius:12px;background:${C.primaryTint}">${icon("bookmark-check", { size: 21, color: C.primary })}</div></div></div>
    <div class="main" style="padding-top:10px;display:flex;flex-direction:column;gap:16px">
      <div><span class="pill" style="background:${C.primaryTint};color:${C.primary}">§${s.number}</span></div>
      <div style="font-size:26px;font-weight:700;line-height:1.4;margin-top:-6px">${s.title}</div>
      ${markdown(s.bodyMd)}
      <div style="border-radius:16px;background:${C.primaryTint};padding:14px;display:flex;align-items:center;gap:12px">${iconTile("list-checks", "primary", 44)}
        <div style="flex:1"><div style="font-size:15px;font-weight:700">ይህንን ክፍል ተለማመድ</div><div style="font-size:12.5px;color:${C.text2}">ተዛማጅ ጥያቄዎች፦ ${pack.questions.filter((q) => q.sectionIds.includes(s.id)).length}</div></div>
        ${icon("chevron-right", { size: 20, color: C.text3 })}</div>
    </div>
    <div class="footer" style="display:flex;gap:10px">
      <div class="btn" style="flex:1;border:1.5px solid ${C.border};background:#fff;font-weight:600;color:${C.text2};font-size:14px">${icon("chevron-left", { size: 18, color: C.text2 })}§${prev.number}</div>
      <div class="btn" style="flex:1;background:${C.primary};color:#fff;font-size:14px">§${next.number}${icon("chevron-right", { size: 18, color: "#fff" })}</div>
    </div>${gestureOnly}`);
}

// ---------- 06. Home: greeting, continue, quick actions, readiness, daily goal ----------
function homeScreen() {
  const topic = pack.topics.find((t) => t.name === "ቅድሚያ የሚያሰጡ ምልክቶች") || pack.topics.find((t) => t.parentId);
  const lc = pack.licenceCategories.find((l) => l.isDefault);
  const actions = [["book-open", "primary", "መጽሐፉን ያንብቡ"], ["list-checks", "success", "ጥያቄዎችን ይለማመዱ"], ["clipboard-check", "accent", "ሞዴል ፈተና ይውሰዱ"], ["signpost", "info", "የትራፊክ ምልክቶች"]];
  return page(`${statusBar}<div class="main" style="padding-top:8px">
    <div style="display:flex;align-items:flex-start;gap:12px">
      <div style="flex:1"><div style="font-size:14px;color:${C.text2}">እንደምን አደሩ</div><div style="font-size:28px;font-weight:700;line-height:1.35">ሔዋን</div></div>
      <span class="pill" style="background:#fff;border:1px solid ${C.border};padding:6px 12px;margin-top:6px">${icon("languages", { size: 16, color: C.primary, stroke: 2.2 })}አማርኛ</span>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
      <span class="pill" style="background:#fff;border:1px solid ${C.border};padding:5px 12px">${icon("id-card", { size: 15, color: C.primary })}${lc.name}${icon("chevron-down", { size: 14, color: C.text3 })}</span>
      <span class="pill" style="background:${C.primaryTint};color:${C.primary}">${icon("wifi", { size: 14, color: C.primary, stroke: 2.2 })}መስመር ላይ</span>
      <span class="pill" style="background:${C.accentTint};color:${C.accentText}">${icon("crown", { size: 14, color: C.accentText })}ፕሪሚየም ንቁ ነው</span>
    </div>
    <div class="card shadow" style="padding:14px;margin-top:16px">
      <div style="font-size:12px;color:${C.text2};margin-bottom:8px">ካቆሙበት ይቀጥሉ</div>
      <div style="display:flex;align-items:center;gap:12px">${iconTile("list-checks", "success", 48)}
        <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700;line-height:1.45">ልምምድ፦ ${topic.name}</div><div style="font-size:12.5px;color:${C.text2}">ጥያቄ 12 ከ20</div></div>
        <div style="width:44px;height:44px;border-radius:50%;background:${C.primary};display:flex;align-items:center;justify-content:center;flex:none">${icon("play", { size: 20, color: "#fff" })}</div></div>
      <div class="bar" style="margin-top:12px;background:${C.track}"><i style="width:60%;background:${C.success}"></i></div>
    </div>
    <div class="sech">ፈጣን ጅማሮ</div>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;row-gap:12px">
      ${actions.map(([ic, tone, l]) => `<div class="card shadow" style="width:48.5%;min-height:76px;display:flex;align-items:center;gap:12px;padding:12px">${iconTile(ic, tone, 44)}<div style="flex:1;font-size:14px;font-weight:600;line-height:1.4">${l}</div></div>`).join("")}
    </div>
    <div class="card shadow" style="padding:16px;margin-top:20px;display:flex;align-items:center;gap:16px">
      ${ring(0.74, 92, 9, C.success, "ዝግጁ")}
      <div style="flex:1"><div style="font-size:18px;font-weight:700;line-height:1.4">ለፈተና ያለዎት ዝግጁነት</div><div style="font-size:13.5px;color:${C.text2};line-height:1.55;margin-top:4px">በልምምድና በሞዴል ፈተና ውጤቶችዎ ላይ የተመሠረተ።</div></div>
    </div>
    <div class="sech">የዕለቱ ግብ</div>
    <div style="display:flex;gap:12px">
      <div class="card shadow" style="flex:1;padding:12px;display:flex;align-items:center;gap:10px">${iconTile("flame", "accent", 40)}<div><div style="font-size:17px;font-weight:700">5 ቀን</div><div style="font-size:12px;color:${C.text2}">ተከታታይ ቀናት</div></div></div>
      <div class="card shadow" style="flex:1;padding:12px;display:flex;align-items:center;gap:10px">${iconTile("target", "primary", 40)}<div><div style="font-size:17px;font-weight:700">14 / 20</div><div style="font-size:12px;color:${C.text2}">የዕለቱ ግብ</div></div></div>
    </div>
    <div class="bar" style="margin-top:12px"><i style="width:70%"></i></div>
    <div class="sech">ተጨማሪ</div>
    <div class="card shadow">
      ${[["flag", "ምልክት የተደረገባቸው ጥያቄዎች", "ምልክት ያደረጉባቸውን ጥያቄዎች ይከልሱ"], ["download", "ከመስመር ውጭ ይዘት", "ዝማኔዎችን ያረጋግጡ እና ማውረዶችን ያስተዳድሩ"],
        ["badge-check", "ክፍያ ያረጋግጡ", "በባንክ ወይም በቴሌብር ዝውውር ከፍለዋል? እዚህ ያረጋግጡ።"]].map(([ic, t, d], i) => `<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;${i ? `border-top:1px solid ${C.border}` : ""}">${iconTile(ic, "primary", 40)}
        <div style="flex:1"><div style="font-size:14.5px;font-weight:600">${t}</div><div style="font-size:12.5px;color:${C.text2};line-height:1.5">${d}</div></div>${icon("chevron-right", { size: 18, color: C.text3 })}</div>`).join("")}
    </div>
  </div>${tabBar(0)}`);
}

// ---------- 07. Practice result with mistakes to review (sign questions, with pictures) ----------
function reviewScreen() {
  const topic = pack.topics.find((t) => t.name === "ቅድሚያ የሚያሰጡ ምልክቶች");
  const qs = pack.questions.filter((q) => q.mediaKey && q.mediaKey.startsWith("signs/1.1.2.3/") && q.type !== "TRUE_FALSE")
    .filter((q) => optionsOf(q).length >= 3).slice(0, 3);
  const sec = pack.sections.find((x) => x.number === "1.1.2.3");
  const cards = qs.map((q, k) => {
    const opts = optionsOf(q);
    const right = opts.find((o) => o.isCorrect), ri = opts.indexOf(right);
    const wrong = opts.find((o, i) => !o.isCorrect && i !== ri) || opts.find((o) => !o.isCorrect);
    const wi = opts.indexOf(wrong);
    const line = (ic, col, label, letter, text) => `<div style="display:flex;gap:8px"><div style="padding-top:2px">${icon(ic, { size: 18, color: col })}</div>
      <div><div style="font-size:12px;color:${C.text2}">${label}</div><div style="font-size:14.5px;line-height:1.55;color:${col}">${letter}  ${text}</div></div></div>`;
    return `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:12px">
      <div style="font-size:15px;font-weight:700;line-height:1.55">${q.text}</div>
      <img src="${media(q.mediaKey)}" style="width:84px;height:84px;object-fit:contain;margin:-4px 0">
      ${line("circle-x", C.danger, "የእርስዎ መልስ", LETTERS[wi], wrong.text)}
      ${line("circle-check", C.success, "ትክክለኛው መልስ", LETTERS[ri], right.text)}
      <div style="display:flex;align-items:center;gap:8px;color:${C.primary};font-size:13.5px;font-weight:600">${icon("book-open", { size: 18, color: C.primary })}በመጽሐፉ ያንብቡ §${sec.number}</div>
    </div>`;
  }).join("");
  return page(`${statusBar}
    <div style="padding:2px 12px 0 16px;flex:none"><div class="hdr"><div style="flex:1;font-size:17px;font-weight:700">የልምምድ ውጤት</div>${icon("x", { size: 24, color: C.text2 })}</div></div>
    <div class="main" style="display:flex;flex-direction:column;gap:${DEV.w < 600 ? 13 : 18}px;padding-top:${DEV.w < 600 ? 0 : 6}px">
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:4px">
        ${ring(0.85, DEV.w < 600 ? 136 : 168, DEV.w < 600 ? 12 : 14, C.success, "ትክክለኛነት")}
        <div style="font-size:13.5px;font-weight:600;color:${C.text2}">${topic.name}</div>
        <div style="display:flex;align-items:center;gap:8px">${icon("party-popper", { size: 20, color: C.success })}<span style="font-size:19px;font-weight:600">በጣም ጥሩ ውጤት!</span></div>
      </div>
      <div class="card" style="display:flex;padding:14px 6px">
        ${[["20 / 20", "የተመለሱ", C.text], ["17", "ትክክል", C.success], ["3", "የተሳሳቱ", C.danger]].map(([v, l, col]) => `<div style="flex:1;text-align:center"><div style="font-size:20px;font-weight:700;color:${col}">${v}</div><div style="font-size:12px;color:${C.text2}">${l}</div></div>`).join("")}
      </div>
      <div style="font-size:15px;font-weight:700;margin-bottom:-6px">ስህተቶችን ይከልሱ</div>
      ${cards}
    </div>
    <div class="footer"><div class="btn" style="background:${C.primary};color:#fff">${icon("circle-x", { size: 19, color: "#fff" })}ስህተቶቼን እንደገና ተለማመድ</div>
      <div style="display:flex;gap:10px;margin-top:10px"><div class="btn" style="flex:1;background:${C.primaryTint};color:${C.primary};font-size:14px">${icon("rotate-ccw", { size: 17, color: C.primary })}እንደገና ተለማመድ</div>
      <div class="btn" style="flex:1;color:${C.primary};font-size:14px">ወደ ልምምድ ተመለስ</div></div></div>${gestureOnly}`);
}

// ---------- 08. Search the whole book: "ቅድሚያ" ----------
function searchScreen() {
  const term = "ቅድሚያ";
  const strip = (md) => (md || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/[#>*|]/g, " ").replace(/:?-{3,}:?/g, " ").replace(/\s+/g, " ").trim();
  const snippet = (text) => {
    const i = text.indexOf(term);
    if (i < 0) return text.slice(0, 110);
    const start = Math.max(0, i - 30);
    return (start > 0 ? "…" : "") + text.slice(start, start + 110) + "…";
  };
  const hl = (s) => esc(s).split(term).join(`<b style="color:${C.primary}">${term}</b>`);
  const sections = pack.sections.filter((s) => s.title.includes(term) || strip(s.bodyMd).includes(term));
  sections.sort((a, b) => (b.title.includes(term) ? 1 : 0) - (a.title.includes(term) ? 1 : 0));
  const signs = pack.trafficSigns.filter((x) => (x.name || "").includes(term) || (x.description || "").includes(term));
  const questions = pack.questions.filter((q) => q.text.includes(term));
  // the app returns at most 60 hits (contentRepo.search), sections first
  let left = 60;
  const take = (arr) => { const n = Math.min(arr.length, left); left -= n; return arr.slice(0, n); };
  const groups = [
    ["የመጽሐፍ ክፍሎች", "book-open", "primary", take(sections).map((s) => [`§${s.number} ${s.title}`, snippet(strip(s.bodyMd))])],
    ["የትራፊክ ምልክቶች", "signpost", "accent", take(signs).map((x) => [x.name, snippet(x.description || "")])],
    ["ጥያቄዎች", "circle-question-mark", "info", take(questions).map((q) => [q.text, ""])],
  ].filter((g) => g[3].length);
  const shown = { "የመጽሐፍ ክፍሎች": 3, "የትራፊክ ምልክቶች": 3, "ጥያቄዎች": 3 };
  return page(`${statusBar}
    <div style="padding:2px 16px 0 12px;flex:none"><div class="hdr">${icon("chevron-left", { size: 24 })}<div style="flex:1;font-size:17px;font-weight:700">ፈልግ</div></div></div>
    <div style="padding:6px 16px 10px;flex:none"><div style="display:flex;align-items:center;gap:8px;border:1.5px solid ${C.primary};background:#fff;border-radius:14px;padding:11px 12px;font-size:15px">
      ${icon("search", { size: 18, color: C.text2 })}<span style="flex:1">${term}<span style="display:inline-block;width:1.5px;height:18px;background:${C.primary};vertical-align:middle;margin-left:1px"></span></span>${icon("x", { size: 18, color: C.text3 })}</div></div>
    <div class="main" style="padding-top:0;display:flex;flex-direction:column;gap:14px">
      ${groups.map(([title, ic, tone, items]) => `<div style="display:flex;flex-direction:column;gap:8px">
        <div style="font-size:14px;font-weight:700;color:${C.text2}">${title} · ${items.length}</div>
        ${items.slice(0, shown[title]).map(([t, sn]) => `<div class="card" style="padding:11px 12px;display:flex;gap:12px;align-items:flex-start">${iconTile(ic, tone, 40)}
          <div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:600;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${hl(t)}</div>
          ${sn ? `<div style="font-size:13px;color:${C.text2};line-height:1.55;margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${hl(sn)}</div>` : ""}</div></div>`).join("")}
      </div>`).join("")}
    </div>${gestureOnly}`);
}

const SCREENS = [
  ["01-learn", learnScreen], ["02-practice", practiceScreen], ["03-mock-test", mockScreen], ["04-signs", signsScreen],
  ["05-reader", readerScreen], ["06-home", homeScreen], ["07-review", reviewScreen], ["08-search", searchScreen],
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--allow-file-access-from-files"] });
  const tab = await browser.newPage();
  const devices = [
    { name: "phone", w: 360, h: 808, dpr: 3, fontScale: 1 },        // 1080x2424, like the Pixel 9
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
          const els = [...document.querySelectorAll(".main *, .main, .hdr *, .footer *")];
          const sizes = els.map((el) => parseFloat(getComputedStyle(el).fontSize));
          els.forEach((el, i) => { el.style.fontSize = sizes[i] * k + "px"; });
        }, dev.fontScale);
      }
      await tab.screenshot({ path: path.join(dir, `${name}.png`) });
      fs.unlinkSync(f);
      console.log("drew", dev.name, name);
    }
  }
  await browser.close();
})();
