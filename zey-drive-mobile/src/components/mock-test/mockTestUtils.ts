import { goToTab } from "@/navigation/helpers";
import type { MockTestOptionInfo, MockTestQuestionDetail } from "@/types/mock-test";

/**
 * Picks a translated string out of a backend `translations` map
 * (`{ am: { text }, en: { text, question } }`), falling back to the source text.
 */
export function getLocalizedString(
  fallback: string,
  translations: Record<string, any> | undefined,
  lang: string,
  keys: string[] = ["text"],
): string {
  if (!lang || !translations?.[lang]) return fallback;
  const entry = translations[lang];
  for (const k of keys) {
    if (typeof entry?.[k] === "string" && entry[k].trim()) return entry[k];
  }
  return fallback;
}

export function getQuestionText(question: MockTestQuestionDetail, lang: string): string {
  return getLocalizedString(question.questionText || "", question.translations, lang, ["text", "question"]);
}

export function getOptionText(option: Pick<MockTestOptionInfo, "text" | "translations">, lang: string): string {
  return getLocalizedString(option.text || "", option.translations, lang, ["text"]);
}

/** 754 → "12:34" (minutes may exceed 59). */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const m = Math.floor(safe / 60).toString().padStart(2, "0");
  const s = (safe % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

/** Ratio 0..1, safe against a zero total. */
export function safeRatio(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.max(0, Math.min(1, part / total));
}

export function formatDate(iso: string | undefined | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

export function formatTimeOfDay(iso: string | undefined | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Tone for a score ratio: ≥ 80 % success, ≥ 60 % accent, otherwise danger. */
export function scoreTone(ratio: number): "success" | "accent" | "danger" {
  if (ratio >= 0.8) return "success";
  if (ratio >= 0.6) return "accent";
  return "danger";
}

/**
 * Leave a results/history screen: if we got here straight from a finished test,
 * go to the Mock tab instead of back into the (now cleared) test screen.
 */
export function leaveToMockTabOrBack(navigation: {
  getState: () => { index: number; routes: { name: string }[] } | undefined;
  goBack: () => void;
  canGoBack: () => boolean;
}): void {
  const state = navigation.getState();
  const prev = state && state.index > 0 ? state.routes[state.index - 1]?.name : undefined;
  if (!navigation.canGoBack() || prev === "MockTestScreen") {
    goToTab(navigation, "Mock");
    return;
  }
  navigation.goBack();
}
