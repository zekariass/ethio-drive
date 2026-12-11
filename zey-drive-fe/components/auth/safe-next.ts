import { isLocale } from '@/i18n/config'

const PROBE_ORIGIN = 'https://zey-drive.invalid'
const AUTH_PATHS = ['/login', '/register', '/password/forgot-password', '/password/reset-password']

/**
 * Returns a same-origin relative path (with its query string) that is safe to navigate to after
 * signing in, or null. Rejects absolute URLs, protocol-relative URLs ("//"), backslashes and auth pages.
 * A leading locale segment is stripped because the i18n router adds the current locale itself.
 */
export function getSafeNext(raw: string | null | undefined): string | null {
  if (!raw) return null
  const value = raw.trim()
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null

  let url: URL
  try {
    url = new URL(value, PROBE_ORIGIN)
  } catch {
    return null
  }
  if (url.origin !== PROBE_ORIGIN) return null

  let pathname = url.pathname
  const firstSegment = pathname.split('/')[1]
  if (isLocale(firstSegment)) pathname = pathname.slice(firstSegment.length + 1) || '/'
  if (pathname.startsWith('//') || AUTH_PATHS.includes(pathname)) return null

  return `${pathname}${url.search}${url.hash}`
}
