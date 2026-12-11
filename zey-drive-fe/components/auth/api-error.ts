import { isAxiosError } from 'axios'

interface ErrorBody {
  message?: unknown
  error?: unknown
  detail?: unknown
}

const asText = (value: unknown) => (typeof value === 'string' && value.trim() ? value : undefined)

/** The server's error message from an API error, or the translated fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError(error)) return fallback
  const data = error.response?.data as ErrorBody | undefined
  if (!data) return fallback
  const nested = data.error && typeof data.error === 'object' ? (data.error as ErrorBody).message : undefined
  return asText(nested) ?? asText(data.message) ?? asText(data.error) ?? asText(data.detail) ?? fallback
}
