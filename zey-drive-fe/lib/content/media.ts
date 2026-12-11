'use client';

import { useSyncExternalStore } from 'react';
import api from '@/lib/api/client';

/**
 * Media keys (CONTRACT §2) are opaque strings like `signs/1.1.1/1.png`. The backend tells us where
 * they are served (`GET /api/v1/content/settings` → mediaBaseUrl: R2/CDN, or `{backend}/media/` locally).
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8085';
const FALLBACK_BASE = `${API_BASE_URL.replace(/\/+$/, '')}/media/`;

let base: string | null = null;
let loading = false;
const listeners = new Set<() => void>();

function load() {
  if (loading || base !== null || typeof window === 'undefined') return;
  loading = true;
  api
    .get('/api/v1/content/settings')
    .then((r) => {
      const url = r.data?.data?.mediaBaseUrl as string | undefined;
      base = url ? (url.endsWith('/') ? url : `${url}/`) : FALLBACK_BASE;
    })
    .catch(() => {
      base = FALLBACK_BASE;
    })
    .finally(() => {
      loading = false;
      listeners.forEach((l) => l());
    });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  load();
  return () => listeners.delete(cb);
}

/** The media base URL (ends with `/`). Falls back to `{API}/media/` until the settings call returns. */
export function useMediaBaseUrl(): string {
  return useSyncExternalStore(
    subscribe,
    () => base ?? FALLBACK_BASE,
    () => FALLBACK_BASE,
  );
}

/** Resolve `media:key`, a bare key, or an absolute URL to a URL. */
export function resolveMedia(src: string | null | undefined, mediaBase: string): string {
  if (!src) return '';
  if (/^(https?:|data:|blob:)/.test(src)) return src;
  const key = src.startsWith('media:') ? src.slice(6) : src;
  return `${mediaBase}${key.replace(/^\/+/, '')}`;
}
