import { learnApi, type SignCategory } from './learn'

/**
 * Traffic signs (`GET /api/v1/content/traffic-signs`: categories with their signs, resolved to one language).
 * One call serves both the category grid and each category page, so it is cached per language and Premium state.
 */
const cache = new Map<string, Promise<SignCategory[]>>()

export function loadTrafficSigns(language: string, force = false, premium = false): Promise<SignCategory[]> {
  // The server hides locked signs, so a Premium user and everyone else get different lists.
  const key = `${language || '_'}|${premium ? 'p' : 'f'}`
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
