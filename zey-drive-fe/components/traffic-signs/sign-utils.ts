import type { Sign } from '@/lib/api/learn'

/** Sign title: its name, else its code, else "Sign n". */
export function signTitle(sign: Sign, fallback: string): string {
  return sign.name?.trim() || fallback
}
