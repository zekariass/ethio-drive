/**
 * Patches Expo/Metro for web support:
 * 1. @expo/cli html.js — adds type="module" to script tags (fixes import.meta syntax error)
 * 2. metro HmrServer.js — wraps entry-point registration in try-catch (fixes crash on web HMR)
 *
 * Run automatically via postinstall, or manually: node scripts/patch-expo-web.js
 */
const fs = require("fs");
const path = require("path");

// ---------- Patch 1: html.js — type="module" ----------
const htmlPath = path.join(
  __dirname, "..", "node_modules", "expo", "node_modules",
  "@expo", "cli", "build", "src", "export", "html.js"
);

if (fs.existsSync(htmlPath)) {
  let html = fs.readFileSync(htmlPath, "utf8");
  const OLD_SCRIPT = '`<script src="${script}" defer></script>`';
  const NEW_SCRIPT = '`<script type="module" src="${script}"></script>`';

  if (html.includes(OLD_SCRIPT)) {
    html = html.replace(OLD_SCRIPT, NEW_SCRIPT);
    fs.writeFileSync(htmlPath, html, "utf8");
    console.log('[patch-expo-web] Patched html.js: added type="module".');
  } else if (html.includes('type="module"')) {
    console.log("[patch-expo-web] html.js already patched.");
  } else {
    console.log("[patch-expo-web] html.js: pattern not found, skipping.");
  }
} else {
  console.log("[patch-expo-web] html.js not found, skipping.");
}

// ---------- Patch 2: HmrServer.js — catch invalid entry-point URLs ----------
const hmrPath = path.join(
  __dirname, "..", "node_modules", "metro", "src", "HmrServer.js"
);

if (fs.existsSync(hmrPath)) {
  let hmr = fs.readFileSync(hmrPath, "utf8");

  const OLD_HMR =
    `data.entryPoints.map((entryPoint) =>
              this._registerEntryPoint(client, entryPoint, sendFn),`;
  const NEW_HMR =
    `data.entryPoints.map(async (entryPoint) => {
              try { return await this._registerEntryPoint(client, entryPoint, sendFn); }
              catch (_e) { /* skip invalid web entry-point URLs */ }
            },`;

  if (hmr.includes(OLD_HMR)) {
    hmr = hmr.replace(OLD_HMR, NEW_HMR);
    fs.writeFileSync(hmrPath, hmr, "utf8");
    console.log("[patch-expo-web] Patched HmrServer.js: wrapped _registerEntryPoint in try-catch.");
  } else if (hmr.includes("skip invalid web entry-point")) {
    console.log("[patch-expo-web] HmrServer.js already patched.");
  } else {
    console.log("[patch-expo-web] HmrServer.js: pattern not found, skipping.");
  }
} else {
  console.log("[patch-expo-web] HmrServer.js not found, skipping.");
}
