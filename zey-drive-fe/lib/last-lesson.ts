/** The lesson last opened in each chapter, kept in this browser so the contents list opens at the right main topic. */
const KEY = 'zey-last-lesson'

function read(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? (v as Record<string, number>) : {}
  } catch {
    return {} // private mode or a broken value
  }
}

export function lastLesson(bookId: number): number | null {
  return read()[bookId] ?? null
}

export function rememberLesson(bookId: number, sectionId: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [bookId]: sectionId }))
  } catch { /* private mode: the first main topic opens instead */ }
}
