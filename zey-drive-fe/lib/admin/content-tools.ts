/**
 * Helpers for the content tools (topics, signs, media, coverage, import, releases, translations).
 * Extra API calls not in `lib/admin/api.ts` live here.
 */
import api from '@/lib/api/client';
import type { TranslationEntity } from './types';

export interface ReleasePreviewCounts {
  version?: number;
  topics: number;
  books: number;
  sections: number;
  questions: number;
  options: number;
  trafficSigns: number;
  trafficSignCategories: number;
  mockTestConfigs: number;
}

/** `GET /admin/content/releases/preview?lang=` builds the next pack in memory (not stored); we only count it. */
export async function releasePreviewCounts(lang = 'am'): Promise<ReleasePreviewCounts> {
  const res = await api.get('/api/v1/admin/content/releases/preview', { params: { lang } });
  const p = (res.data?.data ?? {}) as Record<string, unknown>;
  const n = (k: string) => (Array.isArray(p[k]) ? (p[k] as unknown[]).length : 0);
  return {
    topics: n('topics'),
    books: n('books'),
    sections: n('sections'),
    questions: n('questions'),
    options: n('options'),
    trafficSigns: n('trafficSigns'),
    trafficSignCategories: n('trafficSignCategories'),
    mockTestConfigs: n('mockTestConfigs'),
  };
}

/** Public manifest URL (what the apps poll). */
export function manifestUrl(lang = 'am'): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8085').replace(/\/+$/, '');
  return `${base}/api/v1/content/manifest?lang=${lang}`;
}

/** Translatable fields per entity (BE-1 field names), in source-hash order. */
export interface FieldDef {
  key: string;
  label: string;
  markdown?: boolean;
  multiline?: boolean;
  optional?: boolean;
}

export const ENTITY_FIELDS: Record<TranslationEntity, FieldDef[]> = {
  questions: [{ key: 'question', label: 'Question', multiline: true }],
  options: [{ key: 'text', label: 'Option' }],
  explanations: [{ key: 'text', label: 'Explanation', markdown: true }],
  tips: [{ key: 'content', label: 'Tip', multiline: true }],
  categories: [
    { key: 'name', label: 'Name' },
    { key: 'description', label: 'Description', multiline: true, optional: true },
  ],
  'licence-categories': [
    { key: 'name', label: 'Name' },
    { key: 'description', label: 'Description', multiline: true, optional: true },
  ],
  'traffic-sign-categories': [
    { key: 'name', label: 'Name' },
    { key: 'description', label: 'Description', multiline: true, optional: true },
  ],
  'traffic-signs': [
    { key: 'name', label: 'Name', optional: true },
    { key: 'description', label: 'Description', multiline: true },
  ],
  books: [
    { key: 'title', label: 'Title' },
    { key: 'description', label: 'Description', multiline: true, optional: true },
  ],
  'book-sections': [
    { key: 'title', label: 'Title' },
    { key: 'bodyMd', label: 'Body', markdown: true },
  ],
  'subscription-packages': [
    { key: 'name', label: 'Name' },
    { key: 'description', label: 'Description', multiline: true, optional: true },
    { key: 'featuresMd', label: 'Features', markdown: true, optional: true },
  ],
};

/** Runs `fn` over `items` with at most `limit` in flight. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>, onEach?: (t: T, r: R | undefined, err?: unknown) => void): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      try {
        const r = await fn(item);
        onEach?.(item, r);
      } catch (e) {
        onEach?.(item, undefined, e);
      }
    }
  });
  await Promise.all(workers);
}

/** Lucide icon suggestions for topics (kebab-case, as stored). */
export const TOPIC_ICON_SUGGESTIONS = [
  'signpost', 'traffic-cone', 'triangle-alert', 'octagon', 'octagon-alert', 'milestone', 'route', 'navigation',
  'car', 'bike', 'truck', 'bus', 'fuel', 'gauge', 'wrench', 'shield', 'shield-alert', 'users', 'footprints',
  'baby', 'map', 'circle-parking', 'construction', 'cloud-rain', 'moon', 'siren', 'ambulance', 'heart-pulse',
  'scale', 'book-open',
];

/** kebab-case → PascalCase (lucide `icons` keys). */
export function iconKey(name: string | null | undefined): string {
  return (name ?? '')
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
}
