/**
 * The "how to pay and verify" YouTube video. The server sends only the video id
 * (Back office → Settings → Payments), so nothing here parses links.
 */

/**
 * YouTube identifies an embedding app by the Referer, which a WebView takes from the page's
 * base URL: https:// + the app id. Without it the player shows "Error 153".
 */
export const PLAYER_BASE_URL = "https://com.zeydrive.app";

/** YouTube's minimum player height, in px. */
const MIN_PLAYER_HEIGHT = 200;

/** The id, or null when it is missing or not a YouTube id (it goes into HTML and URLs). */
export function safeVideoId(id: string | null | undefined): string | null {
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const playerHeight = (width: number) => Math.max(MIN_PLAYER_HEIGHT, Math.round((width * 9) / 16));

/** Page with only the player. It starts by itself: it is loaded when the learner taps the thumbnail. */
export function playerHtml(id: string, lang: string): string {
  const query = [
    "autoplay=1",
    "playsinline=1",
    "rel=0",
    "enablejsapi=1",
    `hl=${encodeURIComponent(lang)}`,
    `origin=${encodeURIComponent(PLAYER_BASE_URL)}`,
  ].join("&amp;");
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{border:0;width:100%;height:100%;display:block}</style></head>
<body><iframe id="p" src="https://www.youtube-nocookie.com/embed/${id}?${query}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></body></html>`;
}

/** Pauses the player, keeping its position (the learner goes to Telebirr or the bank app and comes back). */
export const PAUSE_SCRIPT =
  `document.getElementById("p").contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":[]}',"*");true;`;
