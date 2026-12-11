import { learnApi, type SignCategory } from './learn'

/**
 * Traffic signs (`GET /api/v1/content/traffic-signs`: categories with their signs, resolved to one language).
 * One call serves both the category grid and each category page, so it is cached per language.
 */
const cache = new Map<string, Promise<SignCategory[]>>()

export function loadTrafficSigns(language: string, force = false): Promise<SignCategory[]> {
  const key = language || '_'
  if (force || !cache.has(key)) {
    const p = learnApi.trafficSigns().then((list) =>
      [...list]
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id)
        .map((c) => ({ ...c, signs: [...(c.signs ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id) })),
    )
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return cache.get(key)!
}
