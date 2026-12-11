/** Small, framework-free helpers shared by the mock-test pages. */

/** Reads a translated string from a backend `translations` map, falling back to the original text. */
export function localizedText(
  fallback: string | undefined | null,
  source: unknown,
  language: string,
  keys: string[] = ['text']
): string {
  const original = fallback ?? ''
  if (!language || !source || typeof source !== 'object' || !('translations' in source)) return original
  const translations = (source as { translations?: unknown }).translations
  if (!translations || typeof translations !== 'object') return original
  const entry = (translations as Record<string, unknown>)[language]
  if (typeof entry === 'string' && entry.trim()) return entry
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>
    for (const key of keys) {
      const value = record[key]
      if (typeof value === 'string' && value.trim()) return value
    }
  }
  return original
}

/** Extracts the backend error message from an axios-style error, if any. */
export function apiErrorMessage(err: unknown): string | undefined {
  if (!err || typeof err !== 'object' || !('response' in err)) return undefined
  const message = (err as { response?: { data?: { message?: unknown } } }).response?.data?.message
  return typeof message === 'string' && message ? message : undefined
}

/** Formats a number of seconds as m:ss (or h:mm:ss for an hour or more). */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = (safe % 60).toString().padStart(2, '0')
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** Wall-clock time; kept out of render bodies (React 19 purity rules). */
export function nowMs(): number {
  return Date.now()
}

export function isVideoAsset(type: string | undefined | null): boolean {
  return Boolean(type?.toLowerCase().includes('video'))
}
