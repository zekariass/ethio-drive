'use client';

/**
 * Cached reference data for the back office (licence categories, topics, the book tree, content settings).
 * Loaded once per session; call `invalidateRef(key)` after edits that change it.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { adminApi } from './api';
import type { BookAdmin, ContentSettings, LicenceCategory, SectionAdmin, TopicAdmin } from './types';

export interface FlatSection {
  id: number;
  number: string;
  title: string;
  bookId: number;
  bookNumber: string;
  depth: number;
  isFree?: boolean | null;
  effectiveFree?: boolean;
  active?: boolean;
}

interface RefState {
  licences?: LicenceCategory[];
  topics?: TopicAdmin[];
  books?: BookAdmin[];
  sections?: FlatSection[];
  settings?: ContentSettings;
  loading: Partial<Record<RefKey, boolean>>;
  errors: Partial<Record<RefKey, unknown>>;
}

type RefKey = 'licences' | 'topics' | 'books' | 'settings';

const useRefStore = create<RefState>(() => ({ loading: {}, errors: {} }));

const DEFAULT_SETTINGS: ContentSettings = { maxOptions: 4, freeMockTests: 1 };
const EMPTY_LIC: LicenceCategory[] = [];
const EMPTY_TOPICS: TopicAdmin[] = [];
const EMPTY_BOOKS: BookAdmin[] = [];
const EMPTY_SECTIONS: FlatSection[] = [];

function flatten(book: BookAdmin, nodes: SectionAdmin[] | undefined, depth: number, out: FlatSection[]) {
  for (const s of nodes ?? []) {
    out.push({
      id: s.id,
      number: s.number,
      title: s.title?.am || Object.values(s.title ?? {})[0] || '',
      bookId: book.id,
      bookNumber: book.number,
      depth,
      isFree: s.isFree,
      effectiveFree: s.effectiveFree,
      active: s.active,
    });
    flatten(book, s.children, depth + 1, out);
  }
}

const loaders: Record<RefKey, () => Promise<Partial<RefState>>> = {
  licences: async () => ({ licences: await adminApi.licenceCategories() }),
  topics: async () => ({ topics: await adminApi.topics() }),
  settings: async () => ({ settings: await adminApi.contentSettings() }),
  books: async () => {
    const list = await adminApi.books();
    const full = await Promise.all(list.map((b) => adminApi.book(b.id).catch(() => b)));
    full.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.number.localeCompare(b.number, undefined, { numeric: true }));
    const sections: FlatSection[] = [];
    full.forEach((b) => flatten(b, b.sections, 0, sections));
    return { books: full, sections };
  },
};

const inflight: Partial<Record<RefKey, Promise<void>>> = {};

export function loadRef(key: RefKey, force = false): Promise<void> {
  const s = useRefStore.getState();
  const has = key === 'books' ? s.books : s[key];
  if (!force && has) return Promise.resolve();
  if (inflight[key]) return inflight[key]!;
  useRefStore.setState((st) => ({ loading: { ...st.loading, [key]: true }, errors: { ...st.errors, [key]: undefined } }));
  const p = loaders[key]()
    .then((patch) => useRefStore.setState((st) => ({ ...patch, loading: { ...st.loading, [key]: false } })))
    .catch((e) => useRefStore.setState((st) => ({ loading: { ...st.loading, [key]: false }, errors: { ...st.errors, [key]: e } })))
    .finally(() => {
      delete inflight[key];
    });
  inflight[key] = p;
  return p;
}

export const invalidateRef = (key: RefKey) => loadRef(key, true);

export function useLicences() {
  const loading = useRefStore((s) => !!s.loading.licences);
  const data = useRefStore((s) => s.licences);
  useEffect(() => {
    void loadRef('licences');
  }, []);
  return { licences: data ?? EMPTY_LIC, loading: loading && !data };
}

export function useTopics() {
  const data = useRefStore((s) => s.topics);
  const loading = useRefStore((s) => !!s.loading.topics);
  const error = useRefStore((s) => s.errors.topics);
  useEffect(() => {
    void loadRef('topics');
  }, []);
  return { topics: data ?? EMPTY_TOPICS, loading: loading && !data, error, reload: () => invalidateRef('topics') };
}

export function useBookTree() {
  const books = useRefStore((s) => s.books);
  const sections = useRefStore((s) => s.sections);
  const loading = useRefStore((s) => !!s.loading.books);
  const error = useRefStore((s) => s.errors.books);
  useEffect(() => {
    void loadRef('books');
  }, []);
  return { books: books ?? EMPTY_BOOKS, sections: sections ?? EMPTY_SECTIONS, loading: loading && !books, error, reload: () => invalidateRef('books') };
}

export function useContentSettings() {
  const settings = useRefStore((s) => s.settings);
  useEffect(() => {
    void loadRef('settings');
  }, []);
  return settings ?? DEFAULT_SETTINGS;
}

/** All topics flattened: level 1 followed by its children, with a display label. */
export function flattenTopics(tree: TopicAdmin[]): (TopicAdmin & { depth: number; label: string })[] {
  const out: (TopicAdmin & { depth: number; label: string })[] = [];
  const name = (t: TopicAdmin) => t.name?.am || Object.values(t.name ?? {})[0] || t.code;
  for (const t of tree) {
    out.push({ ...t, depth: 0, label: name(t) });
    for (const c of t.children ?? []) out.push({ ...c, depth: 1, label: `${name(t)} › ${name(c)}` });
  }
  return out;
}
