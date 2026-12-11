import type { TFunction } from "i18next";
import { CommonActions } from "@react-navigation/native";

/** mm:ss (or h:mm:ss) countdown text. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "12 min 30 s" style duration (count-neutral strings). */
export function formatDuration(sec: number | null | undefined, t: TFunction): string {
  const safe = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m === 0) return t("mockOffline.common.seconds", { count: s });
  if (s === 0) return t("mockOffline.common.minutes", { count: m });
  return t("mockOffline.common.minutesSeconds", { m, s });
}

/** Local date + time, e.g. 11/12/2026 14:05. */
export function formatDateTime(ms: number | null | undefined): string {
  if (!ms) return "–";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function secondsLeft(deadlineAt: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

/**
 * Sessions that were submitted (or are being submitted) in this JS session.
 * The test screen's "leave?" guard lets these through without asking.
 */
export const finishedMockSessions = new Set<string>();

/** Stack: Tabs (Mock tab) → MockResults. Drops the test + review screens. */
export function resetToResults(sessionId: string) {
  return CommonActions.reset({
    index: 1,
    routes: [
      { name: "Tabs", state: { routes: [{ name: "Mock" }] } },
      { name: "MockResults", params: { sessionId } },
    ],
  });
}

/** Stack: Tabs on the Mock tab. */
export function resetToMockTab() {
  return CommonActions.reset({
    index: 0,
    routes: [{ name: "Tabs", state: { routes: [{ name: "Mock" }] } }],
  });
}

/** Ratio 0..1 safe against zero totals. */
export function ratio(part: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(1, part / total)) : 0;
}
